import { describe, expect, it } from "vitest";
import {
  ProfileSchema,
  ROLE_FAMILIES,
  SKILLS_BY_FAMILY,
  SKILL_LABELS,
  generateProfiles,
  isFamilySkill,
  resolveSkillInput,
  scorePair,
  skillLabel,
} from "../src";
import { recruiter, seeker } from "./fixtures";

describe("skill lists", () => {
  it("gives every role family 20 to 30 unique, labelled tags", () => {
    expect(ROLE_FAMILIES).toHaveLength(12);
    for (const family of ROLE_FAMILIES) {
      const list = SKILLS_BY_FAMILY[family.id];
      expect(list.length, family.id).toBeGreaterThanOrEqual(20);
      expect(list.length, family.id).toBeLessThanOrEqual(30);
      expect(new Set(list).size).toBe(list.length);
      for (const id of list) expect(SKILL_LABELS[id]).toBeTruthy();
    }
  });

  it("lets a tag belong to more than one family", () => {
    expect(isFamilySkill("finance", "excel")).toBe(true);
    expect(isFamilySkill("sales", "excel")).toBe(true);
    expect(isFamilySkill("engineering", "excel")).toBe(false);
  });

  it("covers non technical work", () => {
    expect(SKILLS_BY_FAMILY.marketing).toEqual(expect.arrayContaining(["seo", "copywriting", "paid_ads", "email_marketing", "analytics"]));
    expect(SKILLS_BY_FAMILY.finance).toEqual(expect.arrayContaining(["financial_modeling", "auditing", "fpa", "excel"]));
  });
});

describe("custom skills", () => {
  it("trims and lowercases a custom skill", () => {
    expect(resolveSkillInput("  Notion   AI ", "marketing")).toEqual({ ok: true, value: "notion ai", custom: true });
  });

  it("maps typed names of family tags to the tag", () => {
    expect(resolveSkillInput("seo", "marketing")).toEqual({ ok: true, value: "seo", custom: false });
    expect(resolveSkillInput("Financial Modelling", "finance")).toEqual({ ok: true, value: "financial_modeling", custom: false });
  });

  it("treats a known tag from another family as the custom slot", () => {
    expect(resolveSkillInput("Python", "marketing")).toEqual({ ok: true, value: "python", custom: true });
  });

  it("rejects links, emails and junk", () => {
    expect(resolveSkillInput("jane.dev", "content").ok).toBe(false);
    expect(resolveSkillInput("me@x.com", "content").ok).toBe(false);
    expect(resolveSkillInput("x", "content").ok).toBe(false);
    expect(resolveSkillInput("<script>", "content").ok).toBe(false);
  });

  it("shows custom skills as typed and known ones by label", () => {
    expect(skillLabel("notion ai")).toBe("notion ai");
    expect(skillLabel("fpa")).toBe("FP&A");
  });
});

describe("profile schema skills", () => {
  const marketer = (skills: string[]) => seeker({ roleFamily: "marketing", skills, links: {} });

  it("accepts family tags plus one custom skill", () => {
    expect(ProfileSchema.safeParse(marketer(["seo", "copywriting", "notion ai"])).success).toBe(true);
  });

  it("rejects a second custom skill", () => {
    expect(ProfileSchema.safeParse(marketer(["seo", "notion ai", "python"])).success).toBe(false);
  });

  it("rejects custom skills that are not normalized", () => {
    expect(ProfileSchema.safeParse(marketer(["seo", "copywriting", "Notion AI"])).success).toBe(false);
  });

  it("rejects tags from another family beyond the custom slot", () => {
    expect(ProfileSchema.safeParse(seeker({ skills: ["typescript", "seo", "copywriting"] })).success).toBe(false);
  });
});

describe("matching custom skills", () => {
  it("matches a custom skill only by exact string", () => {
    const s = seeker({ roleFamily: "marketing", skills: ["seo", "copywriting", "notion ai"], links: {} });
    expect(scorePair(s, recruiter({ roleFamily: "marketing", mustHaveSkills: ["notion ai"] })).sharedSkills).toEqual(["notion ai"]);
    expect(scorePair(s, recruiter({ roleFamily: "marketing", mustHaveSkills: ["notion-ai"] })).sharedSkills).toEqual([]);
  });
});

describe("generator skills", () => {
  it("draws every profile's skills from its own family", () => {
    const { seekers, recruiters } = generateProfiles();
    for (const s of seekers) for (const id of s.skills) expect(isFamilySkill(s.roleFamily, id)).toBe(true);
    for (const r of recruiters) {
      if (r.hiringMode === "role") for (const id of r.mustHaveSkills) expect(isFamilySkill(r.roleFamily, id)).toBe(true);
      else for (const id of r.wildcardSkills) expect(isFamilySkill("all", id)).toBe(true);
    }
    expect(new Set(seekers.map((p) => p.roleFamily)).size).toBeGreaterThanOrEqual(8);
  });
});
