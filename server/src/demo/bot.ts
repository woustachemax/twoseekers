import { randomUUID } from "node:crypto";
import {
  BOT_OPENER_DELAY_MS,
  BOT_SHARE_DELAY_MS,
  BOT_SHARE_PROBABILITY,
  BOT_SPARK_DELAY_MS,
  BOT_TYPING,
  MESSAGE_MAX,
  SPARK_UNLOCK_METER,
  scriptedReply,
  type BotPersona,
  type ServerEvent,
  type Stage,
} from "@two-seekers/shared";
import type { ChatHub, Connection } from "../chat/hub";
import { generateReply, type Turn } from "./llm";

export type BotOptions = {
  timeScale: number;
  shareProbability: number;
  random: () => number;
  reply: (bot: BotPersona, stage: Stage, transcript: Turn[]) => Promise<string | null>;
  onDone: (bot: BotRunner) => void;
};

const between = (random: () => number, range: { min: number; max: number }) => range.min + random() * (range.max - range.min);

export class BotRunner {
  readonly connection: Connection;
  private transcript: Turn[] = [];
  private stage: Stage = 0;
  private meter = 0;
  private startedAt = 0;
  private sparkUnlockMs = 0;
  private reached60At: number | null = null;
  private sparkTimer: NodeJS.Timeout | null = null;
  private replying = false;
  private replyAgain = false;
  private lastSent = "";
  private timers = new Set<NodeJS.Timeout>();
  private done = false;

  constructor(
    readonly persona: BotPersona,
    private hub: ChatHub,
    private options: BotOptions,
  ) {
    const id = `bot:${persona.id}:${randomUUID()}`;
    this.connection = { id, sessionId: id, bot: true, send: (event) => this.onEvent(event) };
  }

  private later(ms: number, fn: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.done) fn();
    }, ms * this.options.timeScale);
    this.timers.add(timer);
    return timer;
  }

  private act(event: Parameters<ChatHub["handle"]>[1]) {
    if (!this.done) this.hub.handle(this.connection.id, event);
  }

  private onEvent(event: ServerEvent) {
    switch (event.type) {
      case "matched":
        this.startedAt = Date.now();
        this.sparkUnlockMs = event.sparkUnlockMs;
        this.later(between(this.options.random, BOT_OPENER_DELAY_MS), () => this.say(this.persona.opener));
        return;
      case "message":
        if (event.from === "them") {
          this.transcript.push({ from: "human", text: event.text });
          this.queueReply();
        }
        return;
      case "blocked":
        this.say(scriptedReply(this.persona, "", this.transcript.length, 0), false);
        return;
      case "chemistry":
        this.meter = event.value;
        this.considerSpark();
        return;
      case "sparked":
        this.stage = 1;
        if (this.sparkTimer) clearTimeout(this.sparkTimer);
        if (this.options.random() < this.options.shareProbability) {
          this.later(between(this.options.random, BOT_SHARE_DELAY_MS), () => this.act({ type: "share" }));
        }
        return;
      case "shared":
        this.stage = 2;
        return;
      case "ended":
        this.finish();
        return;
    }
  }

  private considerSpark() {
    if (this.stage > 0 || this.sparkTimer || this.meter < SPARK_UNLOCK_METER) return;
    this.reached60At ??= Date.now();
    const afterMeter = this.reached60At + between(this.options.random, BOT_SPARK_DELAY_MS) * this.options.timeScale;
    const afterUnlock = this.startedAt + this.sparkUnlockMs + 1000;
    const wait = Math.max(afterMeter, afterUnlock) - Date.now();
    this.sparkTimer = setTimeout(() => {
      if (!this.done && this.stage === 0) this.act({ type: "spark" });
    }, Math.max(0, wait));
    this.timers.add(this.sparkTimer);
  }

  private queueReply() {
    if (this.replying) {
      this.replyAgain = true;
      return;
    }
    void this.reply();
  }

  private async reply() {
    this.replying = true;
    const lastHuman = [...this.transcript].reverse().find((t) => t.from === "human")?.text ?? "";
    const generated = await this.options.reply(this.persona, this.stage, this.transcript).catch(() => null);
    const text = (generated ?? scriptedReply(this.persona, lastHuman, this.transcript.length, this.stage)).slice(0, MESSAGE_MAX);
    if (this.done) return;
    this.act({ type: "typing", typing: true });
    const words = text.split(/\s+/).length;
    const delay = Math.min(BOT_TYPING.maxMs, BOT_TYPING.baseMs + words * BOT_TYPING.perWordMs);
    this.later(delay, () => {
      this.say(text);
      this.replying = false;
      if (this.replyAgain) {
        this.replyAgain = false;
        void this.reply();
      }
    });
  }

  private say(text: string, record = true) {
    if (this.done || text === this.lastSent) return;
    this.lastSent = text;
    if (record) this.transcript.push({ from: "bot", text });
    this.act({ type: "message", text });
  }

  finish() {
    if (this.done) return;
    this.done = true;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.hub.disconnect(this.connection.id);
    this.options.onDone(this);
  }
}

export const defaultBotOptions = (overrides: Partial<BotOptions> & Pick<BotOptions, "onDone">): BotOptions => ({
  timeScale: 1,
  shareProbability: BOT_SHARE_PROBABILITY,
  random: Math.random,
  reply: generateReply,
  ...overrides,
});
