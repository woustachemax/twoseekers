export const DEMO_WAIT_MS = 8000;
export const BOT_SPARK_DELAY_MS = { min: 5000, max: 20000 } as const;
export const BOT_SHARE_DELAY_MS = { min: 3000, max: 8000 } as const;
export const BOT_SHARE_PROBABILITY = 0.9;
export const BOT_OPENER_DELAY_MS = { min: 1200, max: 2500 } as const;
export const BOT_TYPING = { baseMs: 700, perWordMs: 180, maxMs: 7000 } as const;
export const BOT_REPLY_MAX_WORDS = 40;
export const BOT_MODEL = "claude-haiku-5-5";
