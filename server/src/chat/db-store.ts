import { eq, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { blocks, chats, profiles, shares, sparks } from "../db/schema";
import type { ChatStore } from "./store";

export const dbStore: ChatStore = {
  async saveProfile(sessionId, profile) {
    await db
      .insert(profiles)
      .values({ sessionId, role: profile.role, data: profile })
      .onConflictDoUpdate({ target: profiles.sessionId, set: { role: profile.role, data: profile, updatedAt: new Date() } });
  },
  async chatStarted(chat) {
    await db.insert(chats).values(chat);
  },
  async pressed(kind, chatId, sessionId) {
    await db
      .insert(kind === "spark" ? sparks : shares)
      .values({ chatId, sessionId })
      .onConflictDoNothing();
  },
  async chatEnded(chat) {
    const { id, ...rest } = chat;
    await db.update(chats).set(rest).where(eq(chats.id, id));
  },
  async closeDangling() {
    const rows = await db
      .update(chats)
      .set({ endedAt: new Date(), endReason: "left" })
      .where(isNull(chats.endedAt))
      .returning({ id: chats.id });
    return rows.length;
  },
  async loadBlocks() {
    const rows = await db.select({ a: blocks.blockerSessionId, b: blocks.blockedSessionId }).from(blocks);
    return rows.map((r) => [r.a, r.b] as [string, string]);
  },
};
