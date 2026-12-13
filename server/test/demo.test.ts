import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_WAIT_MS, type Profile, type ServerEvent } from "@two-seekers/shared";
import { ChatHub } from "../src/chat/hub";
import { DemoManager } from "../src/demo/manager";

const seeker: Profile = {
  role: "seeker", roleFamily: "engineering", skills: ["typescript", "react", "node"], experienceBand: "5_8",
  basedIn: "in", targetCountry: "in", openToRemote: "yes", authorizedCountries: ["in"],
  salaryBand: "in_2000000_3500000", talkAbout: "Moving into platform work", links: { github: "https://github.com/me-dev" },
};

let hub: ChatHub;
let demo: DemoManager;
let inbox: ServerEvent[];
let replies: string[];

beforeEach(() => {
  vi.useFakeTimers();
  inbox = [];
  replies = [];
  hub = new ChatHub({ sparkUnlockMs: 5_000, demoBots: true, log: () => {} });
  demo = new DemoManager(hub, {
    timeScale: 1,
    shareProbability: 1,
    random: () => 0,
    reply: async (_bot, _stage, transcript) => {
      const text = `Thanks for sharing that, here is a thoughtful reply number ${transcript.length}`;
      replies.push(text);
      return text;
    },
  });
  hub.connect({ id: "me", sessionId: "me", send: (e) => inbox.push(e) });
});

afterEach(() => {
  demo.stop();
  hub.stop();
  vi.useRealTimers();
});

const last = (type: ServerEvent["type"]) => [...inbox].reverse().find((e) => e.type === type);

async function flush(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

describe("demo mode", () => {
  it("matches a waiting demo user with the best bot after 8 seconds", async () => {
    hub.handle("me", { type: "join", profile: seeker, demo: true });
    demo.tick();
    expect(last("matched")).toBeUndefined();
    await flush(DEMO_WAIT_MS);
    demo.tick();
    const matched = last("matched");
    expect(matched).toMatchObject({ type: "matched", demo: true, partner: { role: "recruiter", roleFamily: "engineering" } });
    expect(demo.activeBots()).toBe(1);
  });

  it("never gives a bot to someone who did not ask for a demo", async () => {
    hub.handle("me", { type: "join", profile: seeker });
    await flush(DEMO_WAIT_MS * 3);
    demo.tick();
    expect(last("matched")).toBeUndefined();
  });

  it("opens, replies, sparks and shares so a solo demo reaches the full reveal", async () => {
    hub.handle("me", { type: "join", profile: seeker, demo: true });
    await flush(DEMO_WAIT_MS);
    demo.tick();
    await flush(3000);
    expect(inbox.some((e) => e.type === "message" && e.from === "them")).toBe(true);

    for (let i = 0; i < 5; i++) {
      hub.handle("me", { type: "message", text: `Here is a thoughtful message number ${i} about my work` });
      await flush(8000);
    }
    const meter = last("chemistry");
    expect(meter && meter.type === "chemistry" && meter.value).toBeGreaterThanOrEqual(60);

    hub.handle("me", { type: "spark" });
    await flush(25_000);
    expect(last("sparked")).toMatchObject({ partner: { stage: 1, role: "recruiter" } });

    hub.handle("me", { type: "share" });
    await flush(10_000);
    const shared = last("shared");
    expect(shared).toMatchObject({ partner: { stage: 2 } });
    expect(shared && shared.type === "shared" && Object.keys(shared.partner.links).length).toBeGreaterThan(0);
  });

  it("replaces a bot message that moderation blocks with a safe scripted line", async () => {
    demo = new DemoManager(hub, { timeScale: 1, random: () => 0, reply: async () => "We are Ledgerline, come join us" });
    hub.handle("me", { type: "join", profile: seeker, demo: true });
    await flush(DEMO_WAIT_MS);
    demo.tick();
    await flush(3000);
    hub.handle("me", { type: "message", text: "Which company is this?" });
    await flush(9000);
    const fromBot = inbox.filter((e) => e.type === "message" && e.from === "them").map((e) => (e.type === "message" ? e.text : ""));
    expect(fromBot.some((t) => /Ledgerline/.test(t))).toBe(false);
    expect(fromBot.length).toBeGreaterThanOrEqual(2);
  });

  it("disconnects the bot when the chat ends", async () => {
    hub.handle("me", { type: "join", profile: seeker, demo: true });
    await flush(DEMO_WAIT_MS);
    demo.tick();
    hub.handle("me", { type: "skip" });
    expect(demo.activeBots()).toBe(0);
    expect(hub.stats().connections).toBe(1);
  });
});
