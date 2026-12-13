import { and, desc, eq, or, sql } from "drizzle-orm";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import type { HistoryItem, StatsResponse, VisibleProfile } from "@two-seekers/shared";
import { hub } from "../chat/routes";
import { db } from "../db/client";
import { blocks, chats, feedback } from "../db/schema";
import { sessionFromRequest } from "../session";

type Vars = { Variables: { sessionId: string } };

export const account = new Hono<Vars>();

const requireSession: MiddlewareHandler<Vars> = async (c, next) => {
  const sessionId = await sessionFromRequest(c);
  if (!sessionId) return c.json({ error: "No session" }, 401);
  c.set("sessionId", sessionId);
  await next();
};

for (const path of ["/history", "/me/*", "/chats/*"]) account.use(path, requireSession);

const mine = (sessionId: string) => or(eq(chats.seekerSessionId, sessionId), eq(chats.recruiterSessionId, sessionId));

account.get("/history", async (c) => {
  const me = c.get("sessionId");
  const rows = await db
    .select({ chat: chats, verdict: feedback.verdict })
    .from(chats)
    .leftJoin(feedback, and(eq(feedback.chatId, chats.id), eq(feedback.sessionId, me)))
    .where(mine(me))
    .orderBy(desc(chats.startedAt))
    .limit(50);
  const items: HistoryItem[] = rows.map(({ chat, verdict }) => {
    const you = chat.seekerSessionId === me ? "seeker" : "recruiter";
    return {
      id: chat.id,
      you,
      demo: chat.demo,
      startedAt: chat.startedAt.toISOString(),
      endedAt: chat.endedAt?.toISOString() ?? null,
      finalMeter: chat.finalMeter,
      sparked: chat.stage >= 1,
      shared: chat.stage >= 2,
      partner: ((you === "seeker" ? chat.seekerSees : chat.recruiterSees) as VisibleProfile | null) ?? null,
      feedback: verdict ?? null,
    };
  });
  return c.json({ items });
});

account.get("/me/stats", async (c) => {
  const me = c.get("sessionId");
  const [row] = await db
    .select({
      chats: sql<number>`count(*)::int`,
      sparks: sql<number>`count(*) filter (where ${chats.stage} >= 1)::int`,
      shares: sql<number>`count(*) filter (where ${chats.stage} >= 2)::int`,
    })
    .from(chats)
    .where(mine(me));
  return c.json(row satisfies StatsResponse);
});

const FeedbackBody = z.object({ verdict: z.enum(["again", "not_fit", "report"]) });

account.post("/chats/:id/feedback", async (c) => {
  const me = c.get("sessionId");
  const chatId = c.req.param("id");
  if (!z.uuid().safeParse(chatId).success) return c.json({ error: "Unknown chat" }, 404);
  const body = FeedbackBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "verdict must be again, not_fit or report" }, 400);

  const [chat] = await db.select().from(chats).where(and(eq(chats.id, chatId), mine(me))).limit(1);
  if (!chat) return c.json({ error: "Unknown chat" }, 404);

  await db
    .insert(feedback)
    .values({ chatId, sessionId: me, verdict: body.data.verdict })
    .onConflictDoUpdate({ target: [feedback.chatId, feedback.sessionId], set: { verdict: body.data.verdict, createdAt: new Date() } });

  let blocked = false;
  if (body.data.verdict === "report") {
    const other = chat.seekerSessionId === me ? chat.recruiterSessionId : chat.seekerSessionId;
    if (other) {
      await db.insert(blocks).values({ blockerSessionId: me, blockedSessionId: other, chatId }).onConflictDoNothing();
      hub.addBlock(me, other);
      blocked = true;
    }
  }
  return c.json({ ok: true, blocked });
});
