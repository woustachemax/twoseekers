import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profileRole = pgEnum("profile_role", ["seeker", "recruiter"]);

export const profiles = pgTable("profiles", {
  sessionId: uuid("session_id")
    .primaryKey()
    .references(() => sessions.id, { onDelete: "cascade" }),
  role: profileRole("role").notNull(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const endReason = pgEnum("end_reason", ["timeout", "skipped", "left"]);

export const chats = pgTable(
  "chats",
  {
    id: uuid("id").primaryKey(),
    seekerSessionId: uuid("seeker_session_id").references(() => sessions.id, { onDelete: "set null" }),
    recruiterSessionId: uuid("recruiter_session_id").references(() => sessions.id, { onDelete: "set null" }),
    demo: boolean("demo").notNull().default(false),
    score: integer("score").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    endReason: endReason("end_reason"),
    finalMeter: integer("final_meter").notNull().default(0),
    stage: integer("stage").notNull().default(0),
    seekerSees: jsonb("seeker_sees"),
    recruiterSees: jsonb("recruiter_sees"),
  },
  (t) => [
    index("chats_seeker_idx").on(t.seekerSessionId),
    index("chats_recruiter_idx").on(t.recruiterSessionId),
    check("chats_stage_range", sql`${t.stage} between 0 and 2`),
    check("chats_meter_range", sql`${t.finalMeter} between 0 and 100`),
  ],
);

const pressTable = (name: string) =>
  pgTable(
    name,
    {
      id: uuid("id").primaryKey().defaultRandom(),
      chatId: uuid("chat_id")
        .notNull()
        .references(() => chats.id, { onDelete: "cascade" }),
      sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "set null" }),
      pressedAt: timestamp("pressed_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [uniqueIndex(`${name}_chat_session_idx`).on(t.chatId, t.sessionId)],
  );

export const sparks = pressTable("sparks");
export const shares = pressTable("shares");

export const feedbackVerdict = pgEnum("feedback_verdict", ["again", "not_fit", "report"]);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    verdict: feedbackVerdict("verdict").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("feedback_chat_session_idx").on(t.chatId, t.sessionId)],
);

export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blockerSessionId: uuid("blocker_session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    blockedSessionId: uuid("blocked_session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    chatId: uuid("chat_id").references(() => chats.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("blocks_pair_idx").on(t.blockerSessionId, t.blockedSessionId)],
);

export type Session = typeof sessions.$inferSelect;
export type ChatRow = typeof chats.$inferSelect;
