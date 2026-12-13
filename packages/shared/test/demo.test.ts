import { describe, expect, it } from "vitest";
import { ALL_BOTS, BOT_RECRUITERS, BOT_SEEKERS, ProfileSchema, clampWords, moderateMessage, pickDemoBot, scriptedReply } from "../src";
import { recruiter, seeker } from "./fixtures";

describe("bot roster", () => {
  it("has 6 recruiters including 2 wildcard and 6 seekers", () => {
    expect(BOT_RECRUITERS).toHaveLength(6);
    expect(BOT_SEEKERS).toHaveLength(6);
    expect(BOT_RECRUITERS.filter((b) => b.profile.role === "recruiter" && b.profile.hiringMode === "wildcard")).toHaveLength(2);
  });

  it("gives every bot a valid, distinct profile and persona", () => {
    for (const bot of ALL_BOTS) expect(ProfileSchema.safeParse(bot.profile).success, bot.id).toBe(true);
    expect(new Set(ALL_BOTS.map((b) => b.id)).size).toBe(ALL_BOTS.length);
    expect(new Set(ALL_BOTS.map((b) => b.name)).size).toBe(ALL_BOTS.length);
    expect(new Set(BOT_SEEKERS.map((b) => b.profile.role === "seeker" && b.profile.roleFamily)).size).toBe(6);
  });

  it("writes openers that pass stage 0 moderation", () => {
    for (const bot of ALL_BOTS) {
      const company = bot.profile.role === "recruiter" ? bot.profile.companyName : undefined;
      expect(moderateMessage(bot.opener, { stage: 0, companyName: company }).ok, bot.id).toBe(true);
      for (const line of bot.lines) expect(moderateMessage(line, { stage: 0, companyName: company }).ok, line).toBe(true);
    }
  });
});

describe("picking a demo bot", () => {
  it("picks a bot that passes every hard filter when one exists", () => {
    const pick = pickDemoBot(seeker());
    expect(pick).toMatchObject({ allPassed: true });
    expect(pick?.bot.id).toBe("bot-rec-platform");
    expect(pick?.sharedSkills).toEqual(["typescript", "react", "node"]);
  });

  it("matches a recruiter with a seeker bot", () => {
    const pick = pickDemoBot(recruiter());
    expect(pick?.bot.profile.role).toBe("seeker");
    expect(pick?.bot.id).toBe("bot-seek-dev");
  });

  it("falls back to the closest bot when none passes every filter", () => {
    const pick = pickDemoBot(seeker({ roleFamily: "people", skills: ["recruiting", "sourcing", "coaching"], targetCountry: "hk", openToRemote: "no", salaryBand: "hk_300000_450000", authorizedCountries: [], links: {} }));
    expect(pick).not.toBeNull();
    expect(pick!.allPassed).toBe(false);
  });

  it("skips excluded bots", () => {
    expect(pickDemoBot(seeker(), new Set(["bot-rec-platform"]))?.bot.id).not.toBe("bot-rec-platform");
  });
});

describe("scripted replies", () => {
  const bot = BOT_RECRUITERS[0];

  it("keeps replies under 40 words", () => {
    for (let turn = 0; turn < 8; turn++) {
      const text = scriptedReply(bot, "tell me more", turn);
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(40);
    }
    expect(clampWords(Array(60).fill("word").join(" ")).split(" ")).toHaveLength(40);
  });

  it("answers by keyword", () => {
    expect(scriptedReply(bot, "Is the role remote?", 1)).toMatch(/remote|office/i);
    expect(scriptedReply(bot, "What is your company?", 1)).toMatch(/Spark/);
    expect(scriptedReply(bot, "What is your company?", 1, 1)).toContain("Ledgerline");
  });

  it("never leaks the company name before stage 1", () => {
    for (let turn = 0; turn < 8; turn++) {
      for (const text of ["hello", "what is the salary", "who are you", "send me your linkedin", "team?"]) {
        expect(moderateMessage(scriptedReply(bot, text, turn), { stage: 0, companyName: "Ledgerline" }).ok).toBe(true);
      }
    }
  });
});
