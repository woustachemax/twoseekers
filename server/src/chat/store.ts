import type { Profile, VisibleProfile } from "@two-seekers/shared";

export type ChatStart = {
  id: string;
  seekerSessionId: string | null;
  recruiterSessionId: string | null;
  demo: boolean;
  score: number;
  startedAt: Date;
};

export type ChatEnd = {
  id: string;
  endedAt: Date;
  endReason: "timeout" | "skipped" | "left";
  finalMeter: number;
  stage: number;
  seekerSees: VisibleProfile;
  recruiterSees: VisibleProfile;
};

export type ChatStore = {
  saveProfile(sessionId: string, profile: Profile): Promise<void>;
  chatStarted(chat: ChatStart): Promise<void>;
  pressed(kind: "spark" | "share", chatId: string, sessionId: string | null): Promise<void>;
  chatEnded(chat: ChatEnd): Promise<void>;
  loadBlocks(): Promise<[string, string][]>;
  closeDangling(): Promise<number>;
};

export const memoryStore: ChatStore = {
  saveProfile: async () => {},
  chatStarted: async () => {},
  pressed: async () => {},
  chatEnded: async () => {},
  loadBlocks: async () => [],
  closeDangling: async () => 0,
};
