import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_WAIT_MS, type Profile, type ServerEvent } from "@two-seekers/shared";
import { ChatHub } from "../src/chat/hub";
import { resolveDemoBots } from "../src/demo/flag";
import { DemoManager } from "../src/demo/manager";

describe("DEMO_BOTS default", () => {
  it("is on in development, test and when NODE_ENV is unset", () => {
    expect(resolveDemoBots(undefined, "development")).toBe(true);
    expect(resolveDemoBots(undefined, "test")).toBe(true);
    expect(resolveDemoBots(undefined, undefined)).toBe(true);
  });

  it("is off in production", () => {
    expect(resolveDemoBots(undefined, "production")).toBe(false);
    expect(resolveDemoBots("", "production")).toBe(false);
  });

  it("lets an explicit value win in either direction", () => {
    expect(resolveDemoBots("true", "production")).toBe(true);
    expect(resolveDemoBots("TRUE", "production")).toBe(true);
    expect(resolveDemoBots("1", "production")).toBe(true);
    expect(resolveDemoBots("false", "development")).toBe(false);
    expect(resolveDemoBots("0", undefined)).toBe(false);
  });

  it("treats anything else as unset", () => {
    expect(resolveDemoBots("maybe", "production")).toBe(false);
    expect(resolveDemoBots("maybe", "development")).toBe(true);
  });
});

const seeker: Profile = {
  role: "seeker", roleFamily: "engineering", skills: ["typescript", "react", "node"], experienceBand: "5_8",
  basedIn: "in", targetCountry: "in", openToRemote: "yes", authorizedCountries: ["in"],
  salaryBand: "in_2000000_3500000", talkAbout: "Moving into platform work", links: {},
};

describe("a hub with demo bots off", () => {
  let hub: ChatHub;
  let inbox: ServerEvent[];

  beforeEach(() => {
    vi.useFakeTimers();
    inbox = [];
    hub = new ChatHub({ demoBots: false, log: () => {} });
    hub.connect({ id: "me", sessionId: "me", send: (e) => inbox.push(e) });
  });

  afterEach(() => {
    hub.stop();
    vi.useRealTimers();
  });

  it("ignores the demo flag and keeps the person in the normal queue", async () => {
    hub.handle("me", { type: "join", profile: seeker, demo: true });
    expect(inbox).toEqual([expect.objectContaining({ type: "queued" })]);
    expect(hub.liveCounts()).toEqual({ seekers: 1, recruiters: 0 });
    await vi.advanceTimersByTimeAsync(DEMO_WAIT_MS * 3);
    expect(hub.demoCandidates(0)).toEqual([]);
  });

  it("gives a demo manager nobody to pair, so no bot is ever created", async () => {
    const manager = new DemoManager(hub, { random: () => 0, reply: async () => null });
    hub.handle("me", { type: "join", profile: seeker, demo: true });
    await vi.advanceTimersByTimeAsync(DEMO_WAIT_MS * 2);
    manager.tick();
    expect(manager.activeBots()).toBe(0);
    expect(inbox.some((e) => e.type === "matched")).toBe(false);
    expect(hub.stats().connections).toBe(1);
  });

  it("defaults to off when no option is given", () => {
    const quiet = new ChatHub({ log: () => {} });
    quiet.connect({ id: "x", sessionId: "x", send: () => {} });
    quiet.handle("x", { type: "join", profile: seeker, demo: true });
    expect(quiet.demoCandidates(0)).toEqual([]);
    quiet.stop();
  });
});
