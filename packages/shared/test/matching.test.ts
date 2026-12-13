import { describe, expect, it } from "vitest";
import {
  ProfileSchema,
  compFilter,
  evaluatePair,
  generateProfiles,
  locationFilter,
  rangesOverlap,
  rankRecruiters,
  roleFamilyFilter,
  scorePair,
  sponsorshipFilter,
} from "../src";
import { recruiter, seeker } from "./fixtures";

describe("role family filter", () => {
  it("passes when role families are equal", () => {
    expect(roleFamilyFilter(seeker(), recruiter()).pass).toBe(true);
  });
  it("fails when they differ", () => {
    expect(roleFamilyFilter(seeker({ roleFamily: "data" }), recruiter()).pass).toBe(false);
  });
});

describe("location filter", () => {
  it("passes a remote role when the seeker is open to remote, whatever the countries", () => {
    const r = locationFilter(seeker({ targetCountry: "in" }), recruiter({ roleCountry: "us", locationPolicy: "remote" }));
    expect(r).toMatchObject({ pass: true, reason: "Remote role, open to remote" });
  });
  it("fails a remote role in another country when the seeker is not open to remote", () => {
    const r = locationFilter(
      seeker({ targetCountry: "in", openToRemote: "no" }),
      recruiter({ roleCountry: "us", locationPolicy: "remote" }),
    );
    expect(r.pass).toBe(false);
  });
  it("still passes a remote role in the seeker's target country when the seeker is not open to remote", () => {
    const r = locationFilter(
      seeker({ targetCountry: "us", openToRemote: "no" }),
      recruiter({ roleCountry: "us", locationPolicy: "remote" }),
    );
    expect(r.pass).toBe(true);
  });
  it("passes an onsite role in the target country", () => {
    expect(locationFilter(seeker({ targetCountry: "de" }), recruiter({ roleCountry: "de", locationPolicy: "onsite" })).pass).toBe(true);
  });
  it("fails an onsite role outside the target country even if the seeker is based there", () => {
    const r = locationFilter(seeker({ basedIn: "de", targetCountry: "nl" }), recruiter({ roleCountry: "de", locationPolicy: "onsite" }));
    expect(r.pass).toBe(false);
  });
  it("does not let open to remote rescue a hybrid role abroad", () => {
    const r = locationFilter(seeker({ targetCountry: "in", openToRemote: "yes" }), recruiter({ roleCountry: "gb", locationPolicy: "hybrid" }));
    expect(r.pass).toBe(false);
  });
});

describe("sponsorship filter", () => {
  const needsVisa = seeker({ targetCountry: "gb", authorizedCountries: ["in"] });
  it("passes any remote role", () => {
    expect(sponsorshipFilter(needsVisa, recruiter({ roleCountry: "gb", locationPolicy: "remote" })).pass).toBe(true);
  });
  it("passes when the role country is in the seeker's authorized countries", () => {
    const s = seeker({ authorizedCountries: ["de", "nl"] });
    expect(sponsorshipFilter(s, recruiter({ roleCountry: "nl", locationPolicy: "onsite" })).pass).toBe(true);
  });
  it("passes when the recruiter offers sponsorship", () => {
    expect(sponsorshipFilter(needsVisa, recruiter({ roleCountry: "gb", sponsorship: "yes" })).pass).toBe(true);
  });
  it("fails when the seeker needs a visa and none is offered", () => {
    expect(sponsorshipFilter(needsVisa, recruiter({ roleCountry: "gb", sponsorship: "no" })).pass).toBe(false);
  });
  it("fails for a seeker authorized nowhere on a non remote role without sponsorship", () => {
    const s = seeker({ authorizedCountries: [] });
    expect(sponsorshipFilter(s, recruiter({ roleCountry: "in", locationPolicy: "hybrid" })).pass).toBe(false);
  });
});

describe("comp filter", () => {
  it("passes overlapping bands in the same currency", () => {
    expect(compFilter(seeker(), recruiter()).pass).toBe(true);
  });
  it("passes touching ranges", () => {
    const r = compFilter(seeker({ salaryBand: "in_2000000_3500000" }), recruiter({ compBand: "in_3500000_5000000" }));
    expect(r).toMatchObject({ pass: true, reason: "Pay ranges overlap" });
  });
  it("fails when the seeker wants more than the band pays", () => {
    expect(compFilter(seeker({ salaryBand: "in_3500000_5000000" }), recruiter({ compBand: "in_1000000_2000000" })).pass).toBe(false);
  });
  it("treats the open top band as unbounded", () => {
    expect(compFilter(seeker({ salaryBand: "in_10000000_plus" }), recruiter({ compBand: "in_7500000_10000000" })).pass).toBe(true);
    expect(rangesOverlap({ min: 500, max: null }, { min: 100, max: 400 })).toBe(false);
  });
  it("converts to USD when currencies differ and passes an overlap", () => {
    const s = seeker({ targetCountry: "gb", salaryBand: "gb_70000_90000" });
    const r = recruiter({ roleCountry: "us", compBand: "us_80000_120000" });
    expect(compFilter(s, r)).toMatchObject({ pass: true, reason: "Pay ranges overlap after converting to USD" });
  });
  it("fails a cross currency pair with no overlap after conversion", () => {
    const s = seeker({ targetCountry: "gb", salaryBand: "gb_0_35000" });
    const r = recruiter({ roleCountry: "us", compBand: "us_120000_160000" });
    expect(compFilter(s, r).pass).toBe(false);
  });
});

describe("score", () => {
  it("scores a seeker with exactly 3 skills who has every must-have", () => {
    const s = seeker({ skills: ["typescript", "react", "node"] });
    expect(ProfileSchema.safeParse(s).success).toBe(true);
    const result = scorePair(s, recruiter({ mustHaveSkills: ["typescript", "react"] }));
    expect(result.sharedSkills).toEqual(["typescript", "react"]);
    expect(result.breakdown).toEqual({ mustHave: 70, extraOverlap: 10, seniority: 15 });
    expect(result.score).toBe(95);
  });
  it("gives 100 when skills line up exactly and seniority matches", () => {
    const s = seeker({ skills: ["typescript", "react", "node"] });
    expect(scorePair(s, recruiter({ mustHaveSkills: ["typescript", "react", "node"] })).score).toBe(100);
  });
  it("weights must-have coverage above everything else", () => {
    const half = scorePair(seeker({ skills: ["go", "rust", "typescript"] }), recruiter({ mustHaveSkills: ["typescript", "react"] }));
    expect(half.breakdown.mustHave).toBe(35);
    expect(half.score).toBe(55);
  });
  it("only scores seniority when no skills are shared", () => {
    expect(scorePair(seeker({ skills: ["go", "rust", "java"] }), recruiter()).score).toBe(15);
  });
  it("drops the seniority part as experience bands move apart", () => {
    const far = scorePair(seeker({ experienceBand: "0_2" }), recruiter({ experienceBand: "12_plus" }));
    const near = scorePair(seeker({ experienceBand: "8_12" }), recruiter({ experienceBand: "12_plus" }));
    expect(far.breakdown.seniority).toBe(0);
    expect(near.breakdown.seniority).toBe(11.3);
  });
  it("never reads links or salary", () => {
    const a = evaluatePair(seeker(), recruiter());
    const b = evaluatePair(seeker({ links: { github: "https://github.com/x" } }), recruiter({ links: { linkedin: "https://www.linkedin.com/in/abc" } }));
    expect(a).toEqual(b);
  });
});

describe("ranking", () => {
  it("returns the best scores first and counts eliminations by first failing filter", () => {
    const recruiters = [
      recruiter({ mustHaveSkills: ["go"] }),
      recruiter({ roleFamily: "data", mustHaveSkills: ["sql"] }),
      recruiter({ roleCountry: "gb", compBand: "gb_50000_70000" }),
      recruiter({ compBand: "in_0_500000" }),
      recruiter(),
    ];
    const result = rankRecruiters(seeker(), recruiters);
    expect(result.top.map((t) => t.recruiterIndex)).toEqual([4, 0]);
    expect(result.passedCount).toBe(2);
    expect(result.eliminatedBy).toEqual({ roleFamily: 1, location: 1, sponsorship: 0, comp: 1 });
  });
});

describe("generator", () => {
  it("is repeatable for a seed", () => {
    expect(generateProfiles(7)).toEqual(generateProfiles(7));
    expect(generateProfiles(7)).not.toEqual(generateProfiles(8));
  });
  it("makes 40 valid profiles per side spread across countries with no links", () => {
    const { seekers, recruiters } = generateProfiles();
    expect(seekers).toHaveLength(40);
    expect(recruiters).toHaveLength(40);
    for (const p of [...seekers, ...recruiters]) {
      expect(ProfileSchema.safeParse(p).success).toBe(true);
      expect(p.links).toEqual({});
    }
    expect(new Set(seekers.map((s) => s.targetCountry)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(recruiters.map((r) => r.roleCountry)).size).toBeGreaterThanOrEqual(6);
  });
});
