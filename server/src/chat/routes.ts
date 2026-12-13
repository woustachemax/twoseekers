import { randomUUID } from "node:crypto";
import { upgradeWebSocket } from "@hono/node-server";
import { Hono } from "hono";
import { ClientEventSchema, type ServerEvent } from "@two-seekers/shared";
import { env } from "../env";
import { dbStore } from "./db-store";
import { sessionFromHandshake } from "../session";
import { ChatHub } from "./hub";

export const hub = new ChatHub({ store: dbStore, sparkUnlockMs: env.sparkUnlockMs, demoBots: env.demoBots });

export type DemoHandle = { tick(): void; stop(): void };

async function startDemo(): Promise<DemoHandle> {
  const { DemoManager } = await import("../demo/manager");
  const manager = new DemoManager(hub, {
    timeScale: env.botTimeScale,
    ...(env.botShareProbability !== undefined ? { shareProbability: env.botShareProbability } : {}),
    ...(env.demoWaitMs !== undefined ? { waitMs: env.demoWaitMs } : {}),
  });
  hub.onTick(() => manager.tick());
  return manager;
}

export const demo: DemoHandle | null = env.demoBots ? await startDemo() : null;

type Vars = { Variables: { sessionId: string } };

export const chatRoutes = new Hono<Vars>();

chatRoutes.get(
  "/ws",
  async (c, next) => {
    if (!env.allowedOrigins.includes(c.req.header("origin") ?? "")) return c.text("Forbidden origin", 403);
    const sessionId = await sessionFromHandshake(c);
    if (!sessionId) return c.text("No session", 401);
    c.set("sessionId", sessionId);
    await next();
  },
  upgradeWebSocket((c) => {
    const connId = randomUUID();
    const sessionId = c.get("sessionId");
    return {
      onOpen(_event, ws) {
        hub.connect({
          id: connId,
          sessionId,
          send: (event: ServerEvent) => {
            if (ws.readyState === 1) ws.send(JSON.stringify(event));
          },
        });
      },
      onMessage(event, ws) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(String(event.data));
        } catch {
          return ws.send(JSON.stringify({ type: "error", message: "Invalid message" } satisfies ServerEvent));
        }
        const result = ClientEventSchema.safeParse(parsed);
        if (!result.success) {
          return ws.send(JSON.stringify({ type: "error", message: result.error.issues[0]?.message ?? "Invalid message" } satisfies ServerEvent));
        }
        hub.handle(connId, result.data);
      },
      onClose() {
        hub.disconnect(connId);
      },
      onError() {
        hub.disconnect(connId);
      },
    };
  }),
);
