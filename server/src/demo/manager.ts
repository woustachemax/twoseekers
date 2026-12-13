import { DEMO_WAIT_MS, pickDemoBot } from "@two-seekers/shared";
import type { ChatHub } from "../chat/hub";
import { BotRunner, defaultBotOptions, type BotOptions } from "./bot";

export class DemoManager {
  private running = new Set<BotRunner>();
  private recent = new Map<string, string[]>();

  constructor(
    private hub: ChatHub,
    private options: Partial<Omit<BotOptions, "onDone">> & { waitMs?: number } = {},
  ) {}

  tick() {
    for (const human of this.hub.demoCandidates(this.options.waitMs ?? DEMO_WAIT_MS)) this.startFor(human.id, human.sessionId);
  }

  private startFor(humanConnId: string, sessionId: string) {
    const human = this.hub.waitingList().find((w) => w.id === humanConnId);
    if (!human) return;
    const recent = this.recent.get(sessionId) ?? [];
    const pick = pickDemoBot(human.profile, new Set(recent)) ?? pickDemoBot(human.profile);
    if (!pick) return;
    this.recent.set(sessionId, [...recent, pick.bot.id].slice(-3));

    const bot = new BotRunner(pick.bot, this.hub, defaultBotOptions({ ...this.options, onDone: (b) => this.running.delete(b) }));
    this.running.add(bot);
    this.hub.connect(bot.connection);
    this.hub.handle(bot.connection.id, { type: "join", profile: pick.bot.profile });
    const [seekerId, recruiterId] = human.profile.role === "seeker" ? [human.id, bot.connection.id] : [bot.connection.id, human.id];
    this.hub.pair(seekerId, recruiterId, { score: pick.score, sharedSkills: pick.sharedSkills });
    if (!this.hub.chatState(human.id)) bot.finish();
  }

  activeBots() {
    return this.running.size;
  }

  stop() {
    for (const bot of [...this.running]) bot.finish();
  }
}
