import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { WebSocketServer } from "ws";
import { chatRoutes, demo, hub } from "./chat/routes";
import { pool } from "./db/client";
import { env } from "./env";
import { account } from "./routes/account";
import { debug } from "./routes/debug";
import { ensureSession } from "./session";
import { WS_PROTOCOL } from "./token";

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true }));

app.use("/stats/live", cors({ origin: env.allowedOrigins, allowMethods: ["GET"] }));
app.get("/stats/live", (c) => c.json(hub.liveCounts()));

const withAuth = cors({ origin: env.allowedOrigins, allowMethods: ["GET", "POST"], allowHeaders: ["Authorization", "Content-Type"], maxAge: 600 });
for (const path of ["/session", "/history", "/me/*", "/chats/*"]) app.use(path, withAuth);
app.post("/session", async (c) => {
  const { token } = await ensureSession(c);
  return c.json({ token, demoBots: env.demoBots });
});

app.route("/", chatRoutes);
app.route("/", account);
app.route("/debug", debug);

const started = hub.start();

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
    websocket: {
      server: new WebSocketServer({
        noServer: true,
        maxPayload: 16 * 1024,
        handleProtocols: (protocols) => (protocols.has(WS_PROTOCOL) ? WS_PROTOCOL : false),
      }),
    },
  },
  (info) => {
    console.log(`server listening on http://localhost:${info.port}`);
    console.log(`demo bots ${env.demoBots ? "on" : "off"}`);
  },
);

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  demo?.stop();
  hub.stop();
  server.close();
  await started;
  await hub.drain();
  await pool.end();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
