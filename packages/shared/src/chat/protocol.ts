import { z } from "zod";
import { MESSAGE_MAX } from "../moderation";
import { ProfileSchema } from "../profile";
import type { StageOneView, StageTwoView, StageZeroView, VisibleProfile } from "../visibility";

export const ClientEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("join"), profile: ProfileSchema, demo: z.boolean().optional() }),
  z.object({
    type: z.literal("message"),
    text: z.string().trim().min(1, "Message is empty").max(MESSAGE_MAX, `Messages can be up to ${MESSAGE_MAX} characters`),
  }),
  z.object({ type: z.literal("typing"), typing: z.boolean() }),
  z.object({ type: z.literal("extend") }),
  z.object({ type: z.literal("spark") }),
  z.object({ type: z.literal("share") }),
  z.object({ type: z.literal("skip") }),
  z.object({ type: z.literal("leave") }),
]);

export type ClientEvent = z.infer<typeof ClientEventSchema>;

export type EndReason = "timeout" | "you_skipped" | "partner_skipped" | "partner_left";

export type ServerEvent =
  | { type: "queued"; since: number }
  | {
      type: "matched";
      chatId: string;
      partner: StageZeroView;
      startedAt: number;
      endsAt: number;
      sparkUnlockMs: number;
      demo: boolean;
    }
  | { type: "message"; id: string; from: "you" | "them"; text: string; at: number }
  | { type: "blocked"; notice: string }
  | { type: "typing"; typing: boolean }
  | { type: "extend_state"; you: boolean; them: boolean }
  | { type: "extended"; endsAt: number }
  | { type: "chemistry"; value: number }
  | { type: "spark_state"; you: true }
  | { type: "sparked"; partner: StageOneView; endsAt: number }
  | { type: "share_state"; you: true }
  | { type: "shared"; partner: StageTwoView }
  | { type: "ended"; reason: EndReason; chatId: string }
  | { type: "error"; message: string };

export type Verdict = "again" | "not_fit" | "report";

export type HistoryItem = {
  id: string;
  you: "seeker" | "recruiter";
  demo: boolean;
  startedAt: string;
  endedAt: string | null;
  finalMeter: number;
  sparked: boolean;
  shared: boolean;
  partner: VisibleProfile | null;
  feedback: Verdict | null;
};

export type StatsResponse = { chats: number; sparks: number; shares: number };
