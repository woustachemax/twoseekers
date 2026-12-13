export const CHAT_DURATION_MS = 10 * 60 * 1000;
export const EXTEND_MS = 5 * 60 * 1000;
export const MATCH_TICK_MS = 1000;
export const MATCH_MIN_SCORE = 50;
export const MATCH_RELAXED_MIN_SCORE = 0;
export const MATCH_RELAX_AFTER_MS = 20 * 1000;
export const REMATCH_COOLDOWN_MS = 10 * 60 * 1000;
export const TYPING_IDLE_MS = 3000;
export const TYPING_THROTTLE_MS = 1500;

export const CHEMISTRY = {
  weights: { volume: 35, balance: 20, substance: 25, responsiveness: 20 },
  volumeTarget: 20,
  rampMessages: 10,
  substantialWords: 5,
  quickReplyMs: 60 * 1000,
} as const;

export const SPARK_UNLOCK_METER = 60;
export const SPARK_UNLOCK_MS = 3 * 60 * 1000;
export const SPARK_BONUS_MS = 5 * 60 * 1000;
