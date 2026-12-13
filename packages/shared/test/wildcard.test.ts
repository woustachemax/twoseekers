import { describe, expect, it } from "vitest";
import {
  ProfileSchema,
  WILDCARD_EVERY,
  compFilter,
  findPairings,
  generateProfiles,
  locationFilter,
  roleFamilyFilter,
  scorePair,
  sponsorshipFilter,
  visibleProfile,
} from "../src";
import { recruiter, seeker, wildcardRecruiter } from "./fixtures";

describe("wildcard schema", () => {
  it("accepts a wildcard recruiter without a role family or role title", () => {
    const parsed = ProfileSchema.safeParse(wildcardRecruiter());
    expect(parsed.success).toBe(true);
    expect(parsed.data).not.toHaveProperty("roleFamily");
  });

  it("accepts Any on its own but not mixed with families", () => {
    expect(ProfileSchema.safeParse(wildcardRecruiter({ openFamilies: ["any"] })).success).toBe(true);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ openFamilies: ["any", "data"] })).success).toBe(false);
  });

  it("allows 1 to 4 open families", () => {
    expect(ProfileSchema.safeParse(wildcardRecruiter({ openFamilies: [] })).success).toBe(false);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ openFamilies: ["engineering", "data", "design", "product"] })).success).toBe(true);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ openFamilies: ["engineering", "data", "design", "product", "sales"] })).success).toBe(false);
  });

  it("takes up to 5 skill tags from any family plus one custom", () => {
    expect(ProfileSchema.safeParse(wildcardRecruiter({ wildcardSkills: ["typescript", "figma", "seo", "fpa", "notion ai"] })).success).toBe(true);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ wildcardSkills: ["typescript", "notion ai", "zapier pro"] })).success).toBe(false);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ wildcardSkills: ["a", "b", "c", "d", "e", "f"] })).success).toBe(false);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ wildcardSkills: [] })).success).toBe(false);
  });

  it("still requires company name, comp band and the rest", () => {
    const { companyName: _c, ...noCompany } = wildcardRecruiter();
    expect(ProfileSchema.safeParse(noCompany).success).toBe(false);
    expect(ProfileSchema.safeParse(wildcardRecruiter({ compBand: "gb_50000_70000" })).success).toBe(false);
  });

  it("reads an old recruiter profile without a hiring mode as one role", () => {
    const { hiringMode: _m, ...old } = recruiter();
    const parsed = ProfileSchema.parse(old);
    expect(parsed.role === "recruiter" && parsed.hiringMode).toBe("role");
  });
});

describe("wildcard matching", () => {
  it("passes the role family filter when the seeker's family is open", () => {
    expect(roleFamilyFilter(seeker({ roleFamily: "data", skills: ["sql", "python", "spark"], links: {} }), wildcardRecruiter())).toMatchObject({
      pass: true,
      reason: "Open to Data & ML people",
    });
  });

  it("fails the role family filter for a family that is not open", () => {
    expect(roleFamilyFilter(seeker({ roleFamily: "sales", skills: ["crm", "closing", "excel"], links: {} }), wildcardRecruiter()).pass).toBe(false);
  });

  it("passes every family when the recruiter picked Any", () => {
    const any = wildcardRecruiter({ openFamilies: ["any"] });
    for (const roleFamily of ["sales", "design", "other"] as const) {
      expect(roleFamilyFilter(seeker({ roleFamily, links: {} }), any)).toMatchObject({ pass: true, reason: "Open across all roles" });
    }
  });

  it("leaves location, sponsorship and comp unchanged", () => {
    const s = seeker({ targetCountry: "gb", openToRemote: "no", authorizedCountries: [], salaryBand: "gb_0_35000" });
    const r = wildcardRecruiter({ openFamilies: ["any"], roleCountry: "in", locationPolicy: "onsite", compBand: "in_7500000_10000000" });
    expect(locationFilter(s, r).pass).toBe(false);
    expect(sponsorshipFilter(s, r).pass).toBe(false);
    expect(compFilter(s, r).pass).toBe(false);
  });

  it("scores with the wildcard skills in place of must-haves, same weights", () => {
    const result = scorePair(seeker(), wildcardRecruiter({ wildcardSkills: ["typescript", "sql", "machine_learning", "react"] }));
    expect(result.sharedSkills).toEqual(["typescript", "react"]);
    expect(result.breakdown).toEqual({ mustHave: 35, extraOverlap: 10, seniority: 15 });
    expect(result.score).toBe(60);
  });

  it("pairs a seeker with a wildcard recruiter in the live matchmaker", () => {
    const now = 1_000_000;
    const pairs = findPairings(
      [
        { id: "s", sessionId: "s", profile: seeker(), joinedAt: now - 30_000 },
        { id: "w", sessionId: "w", profile: wildcardRecruiter(), joinedAt: now },
      ],
      now,
    );
    expect(pairs).toEqual([expect.objectContaining({ seekerId: "s", recruiterId: "w" })]);
  });
});

describe("wildcard visibility", () => {
  const w = wildcardRecruiter({ roleTitle: "Founding Engineer" });
  const match = scorePair(seeker(), w);

  it("shows Open across roles at stage 0 and nothing private", () => {
    const view = visibleProfile(w, match, 0);
    expect(view.roleFamily).toBe("open");
    const json = JSON.stringify(view);
    for (const forbidden of ["openFamilies", '"engineering"', '"data"', "wildcardSkills", "machine_learning", "Bluefin", "Founding", "linkedin", "in_2000000", "compBand"]) {
      expect(json).not.toContain(forbidden);
    }
  });

  it("adds open families, skills, company and title at stage 1 but no links or pay", () => {
    const view = visibleProfile(w, match, 1);
    expect(view).toMatchObject({ openFamilies: ["engineering", "data"], skills: w.wildcardSkills, companyName: "Bluefin Systems", roleTitle: "Founding Engineer" });
    const json = JSON.stringify(view);
    for (const forbidden of ["links", "linkedin", "in_2000000", "compBand"]) expect(json).not.toContain(forbidden);
  });

  it("leaves out the role title when a wildcard recruiter skipped it", () => {
    expect(visibleProfile(wildcardRecruiter(), match, 1)).not.toHaveProperty("roleTitle");
  });
});

describe("seeded wildcard recruiters", () => {
  const { recruiters } = generateProfiles();
  const wild = recruiters.filter((r) => r.hiringMode === "wildcard");

  it("makes about 20 percent of recruiters wildcard", () => {
    expect(wild).toHaveLength(recruiters.length / WILDCARD_EVERY);
  });

  it("includes a few set to Any and spreads the rest across families", () => {
    const any = wild.filter((r) => r.openFamilies.includes("any"));
    expect(any.length).toBeGreaterThanOrEqual(2);
    const families = new Set(wild.flatMap((r) => r.openFamilies).filter((f) => f !== "any"));
    expect(families.size).toBeGreaterThanOrEqual(5);
  });

  it("generates only valid profiles", () => {
    for (const r of recruiters) expect(ProfileSchema.safeParse(r).success).toBe(true);
  });
});
