import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAT_DURATION_MS, EXTEND_MS, SPARK_BONUS_MS, SPARK_UNLOCK_MS, type Profile, type ServerEvent } from "@two-seekers/shared";
import { ChatHub } from "../src/chat/hub";
import type { ChatStore } from "../src/chat/store";

const seeker: Profile = {
  role: "seeker", roleFamily: "engineering", skills: ["typescript", "react", "node"], experienceBand: "5_8",
  basedIn: "in", targetCountry: "in", openToRemote: "yes", authorizedCountries: ["in"],
  salaryBand: "in_2000000_3500000", talkAbout: "Moving into platform work", firstName: "Priya",
  links: { github: "https://github.com/priya-dev" },
};
const recruiter: Profile = {
  role: "recruiter", hiringMode: "role", roleFamily: "engineering", mustHaveSkills: ["typescript", "react"], experienceBand: "5_8",
  roleCountry: "in", locationPolicy: "hybrid", sponsorship: "no", compBand: "in_2000000_3500000",
  companyName: "Northwind Labs", roleTitle: "Engineer", pitch: "Platform team",
  links: { jobPosting: "https://jobs.example.com/1" },
};

let hub: ChatHub;
let writes: string[];
const inbox: Record<string, ServerEvent[]> = {};
const last = (id: string, type: ServerEvent["type"]) => [...inbox[id]].reverse().find((e) => e.type === type);
const count = (id: string, type: ServerEvent["type"]) => inbox[id].filter((e) => e.type === type).length;

const recordingStore: ChatStore = {
  saveProfile: async (s) => void writes.push(`profile:${s}`),
  chatStarted: async () => void writes.push("start"),
  pressed: async (kind) => void writes.push(kind),
  chatEnded: async (c) => void writes.push(`end:${c.endReason}:${c.stage}`),
  loadBlocks: async () => [],
  closeDangling: async () => 0,
};

function connect(id: string, sessionId = id) {
  inbox[id] = [];
  hub.connect({ id, sessionId, send: (e) => inbox[id].push(e) });
}

beforeEach(() => {
  vi.useFakeTimers();
  writes = [];
  hub = new ChatHub({ store: recordingStore, log: () => {} });
  connect("s");
  connect("r");
});

afterEach(() => {
  hub.stop();
  vi.useRealTimers();
});

function pair() {
  hub.handle("s", { type: "join", profile: seeker });
  hub.handle("r", { type: "join", profile: recruiter });
}

function chatWarmly(rounds = 6) {
  for (let i = 0; i < rounds; i++) {
    hub.handle("s", { type: "message", text: "Here is a thoughtful message about the work" });
    vi.advanceTimersByTime(5000);
    hub.handle("r", { type: "message", text: "And a thoughtful reply about the team and role" });
    vi.advanceTimersByTime(5000);
  }
}

function unlockSpark() {
  chatWarmly();
  vi.advanceTimersByTime(SPARK_UNLOCK_MS);
}

describe("timer, extend, leave", () => {
  it("matches a seeker and a recruiter with a 10 minute timer", () => {
    pair();
    const m = last("s", "matched");
    expect(m && m.type === "matched" && m.endsAt - m.startedAt).toBe(CHAT_DURATION_MS);
  });

  it("ends the chat for both when the timer runs out", () => {
    pair();
    vi.advanceTimersByTime(CHAT_DURATION_MS - 1);
    expect(last("s", "ended")).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(last("s", "ended")).toMatchObject({ reason: "timeout" });
    expect(last("r", "ended")).toMatchObject({ reason: "timeout" });
  });

  it("only extends when both press, and moves the timeout", () => {
    pair();
    hub.handle("s", { type: "extend" });
    expect(last("r", "extended")).toBeUndefined();
    hub.handle("r", { type: "extend" });
    vi.advanceTimersByTime(CHAT_DURATION_MS);
    expect(last("s", "ended")).toBeUndefined();
    vi.advanceTimersByTime(EXTEND_MS);
    expect(last("s", "ended")).toMatchObject({ reason: "timeout" });
  });

  it("tells the partner when the other side disconnects", () => {
    pair();
    hub.disconnect("s");
    expect(last("r", "ended")).toMatchObject({ reason: "partner_left" });
    vi.advanceTimersByTime(CHAT_DURATION_MS);
    expect(count("r", "ended")).toBe(1);
  });

  it("never matches two tabs of the same session", () => {
    connect("s2", "same");
    connect("r2", "same");
    hub.handle("s2", { type: "join", profile: seeker });
    hub.handle("r2", { type: "join", profile: recruiter });
    expect(last("s2", "matched")).toBeUndefined();
  });

  it("never matches a blocked pair", () => {
    hub.addBlock("r", "s");
    pair();
    expect(last("s", "matched")).toBeUndefined();
  });

  it("does not deliver a blocked message", () => {
    pair();
    hub.handle("s", { type: "message", text: "Is it Northwind Labs?" });
    expect(last("s", "blocked")).toBeDefined();
    expect(inbox.r.some((e) => e.type === "message")).toBe(false);
  });
});

describe("chemistry meter", () => {
  it("sends the same meter value to both sides after every message", () => {
    pair();
    chatWarmly(1);
    expect(count("s", "chemistry")).toBe(2);
    expect(last("s", "chemistry")).toEqual(last("r", "chemistry"));
    chatWarmly(5);
    const meter = last("s", "chemistry");
    expect(meter && meter.type === "chemistry" && meter.value).toBeGreaterThanOrEqual(60);
  });
});

describe("spark", () => {
  it("stays locked before 3 minutes even with high chemistry", () => {
    pair();
    chatWarmly();
    hub.handle("s", { type: "spark" });
    expect(last("s", "error")).toBeDefined();
    expect(last("s", "spark_state")).toBeUndefined();
  });

  it("stays locked after 3 minutes with low chemistry", () => {
    pair();
    vi.advanceTimersByTime(SPARK_UNLOCK_MS);
    hub.handle("s", { type: "spark" });
    expect(last("s", "spark_state")).toBeUndefined();
  });

  it("is blind: the presser waits and the other side hears nothing", () => {
    pair();
    unlockSpark();
    const before = inbox.r.length;
    hub.handle("s", { type: "spark" });
    expect(last("s", "spark_state")).toEqual({ type: "spark_state", you: true });
    expect(inbox.r.length).toBe(before);
  });

  it("reveals stage 1 and adds 5 minutes when both press", () => {
    pair();
    unlockSpark();
    const m = last("s", "matched");
    hub.handle("s", { type: "spark" });
    hub.handle("r", { type: "spark" });
    const toSeeker = last("s", "sparked");
    const toRecruiter = last("r", "sparked");
    expect(toSeeker).toMatchObject({ partner: { stage: 1, companyName: "Northwind Labs", roleTitle: "Engineer" } });
    expect(toRecruiter).toMatchObject({ partner: { stage: 1, firstName: "Priya" } });
    expect(JSON.stringify([toSeeker, toRecruiter])).not.toMatch(/links|github|jobs\.example|in_2000000|salaryBand|compBand/);
    expect(toSeeker && toSeeker.type === "sparked" && m && m.type === "matched" && toSeeker.endsAt - m.endsAt).toBe(SPARK_BONUS_MS);
  });

  it("reveals nothing when the timer ends with one press", () => {
    pair();
    unlockSpark();
    hub.handle("s", { type: "spark" });
    vi.advanceTimersByTime(CHAT_DURATION_MS);
    expect(last("s", "ended")).toMatchObject({ reason: "timeout" });
    expect(count("s", "sparked") + count("r", "sparked")).toBe(0);
    expect(inbox.r.some((e) => e.type === "spark_state")).toBe(false);
    expect(last("r", "ended")).toEqual({ type: "ended", reason: "timeout", chatId: expect.any(String) });
  });
});

describe("share", () => {
  it("is locked before a spark", () => {
    pair();
    hub.handle("s", { type: "share" });
    expect(last("s", "share_state")).toBeUndefined();
  });

  it("is blind, then reveals links to both", () => {
    pair();
    unlockSpark();
    hub.handle("s", { type: "spark" });
    hub.handle("r", { type: "spark" });
    const before = inbox.s.length;
    hub.handle("r", { type: "share" });
    expect(last("r", "share_state")).toEqual({ type: "share_state", you: true });
    expect(inbox.s.length).toBe(before);
    hub.handle("s", { type: "share" });
    expect(last("s", "shared")).toMatchObject({ partner: { stage: 2, links: { jobPosting: "https://jobs.example.com/1" } } });
    expect(last("r", "shared")).toMatchObject({ partner: { stage: 2, links: { github: "https://github.com/priya-dev" } } });
    expect(JSON.stringify(last("s", "shared"))).not.toMatch(/in_2000000|compBand|salaryBand/);
  });

  it("lets links through moderation after a share", () => {
    pair();
    unlockSpark();
    hub.handle("s", { type: "spark" });
    hub.handle("r", { type: "spark" });
    hub.handle("s", { type: "share" });
    hub.handle("r", { type: "share" });
    hub.handle("s", { type: "message", text: "my site is jane.dev" });
    expect(last("r", "message")).toMatchObject({ text: "my site is jane.dev" });
  });
});

describe("persistence", () => {
  it("records start, presses and end in order", async () => {
    pair();
    unlockSpark();
    hub.handle("s", { type: "spark" });
    hub.handle("r", { type: "spark" });
    hub.handle("s", { type: "skip" });
    await vi.runAllTimersAsync();
    expect(writes.filter((w) => !w.startsWith("profile"))).toEqual(["start", "spark", "spark", "end:skipped:1"]);
  });
});
