import { describe, expect, it } from "vitest";
import { COUNTRIES, PAY_BANDS, ProfileSchema, bandToUsd, findBand, normalizeLink } from "../src";
import { recruiter, seeker } from "./fixtures";

describe("pay bands", () => {
  it("gives every country 6 to 8 contiguous bands in its own currency", () => {
    for (const c of COUNTRIES) {
      const bands = PAY_BANDS[c.id];
      expect(bands.length).toBeGreaterThanOrEqual(6);
      expect(bands.length).toBeLessThanOrEqual(8);
      expect(bands.every((b) => b.currency === c.currency)).toBe(true);
      bands.forEach((b, i) => i > 0 && expect(b.min).toBe(bands[i - 1].max));
      expect(bands.at(-1)!.max).toBeNull();
    }
  });

  it("shows India in lakhs with rupee amounts underneath", () => {
    const band = findBand("in", "in_1000000_2000000")!;
    expect(band.label).toBe("₹10–20 LPA");
    expect(band.sublabel).toBe("₹10,00,000 – ₹20,00,000");
  });

  it("converts a band to US dollars", () => {
    expect(bandToUsd(findBand("gb", "gb_50000_70000")!)).toEqual({ min: 65000, max: 91000 });
    expect(bandToUsd(findBand("us", "us_350000_plus")!)).toEqual({ min: 350000, max: null });
  });
});

describe("links", () => {
  it("normalizes profile links to a canonical form", () => {
    expect(normalizeLink("github", "GitHub.com/octocat/")).toEqual({ ok: true, value: "https://github.com/octocat" });
    expect(normalizeLink("linkedin", "http://in.linkedin.com/in/jane-doe?trk=x")).toEqual({
      ok: true,
      value: "https://www.linkedin.com/in/jane-doe",
    });
    expect(normalizeLink("website", "www.Jane.dev/")).toEqual({ ok: true, value: "https://jane.dev" });
    expect(normalizeLink("jobPosting", "boards.greenhouse.io/acme/jobs/123?gh_src=a")).toEqual({
      ok: true,
      value: "https://boards.greenhouse.io/acme/jobs/123?gh_src=a",
    });
  });

  it("rejects links on the wrong domain or with the wrong path shape", () => {
    expect(normalizeLink("github", "gitlab.com/octocat").ok).toBe(false);
    expect(normalizeLink("github", "github.com/octocat/repo").ok).toBe(false);
    expect(normalizeLink("linkedin", "linkedin.com/company/acme").ok).toBe(false);
    expect(normalizeLink("dribbble", "evil-dribbble.com/jane").ok).toBe(false);
    expect(normalizeLink("website", "javascript:alert(1)").ok).toBe(false);
    expect(normalizeLink("website", "not a link").ok).toBe(false);
  });
});

describe("profile schema", () => {
  it("accepts valid seeker and recruiter profiles", () => {
    expect(ProfileSchema.safeParse(seeker()).success).toBe(true);
    expect(ProfileSchema.safeParse(recruiter()).success).toBe(true);
  });

  it("requires the salary band to belong to the target country", () => {
    expect(ProfileSchema.safeParse(seeker({ targetCountry: "gb" })).success).toBe(false);
  });

  it("enforces 3 to 5 unique seeker skills", () => {
    expect(ProfileSchema.safeParse(seeker({ skills: ["typescript", "react"] })).success).toBe(false);
    expect(ProfileSchema.safeParse(seeker({ skills: ["typescript", "react", "react"] })).success).toBe(false);
    expect(ProfileSchema.safeParse(seeker({ skills: ["typescript", "react", "node", "go", "rust", "sql"] })).success).toBe(false);
  });

  it("normalizes links and rejects ones not allowed for the role family", () => {
    const parsed = ProfileSchema.parse(seeker({ links: { github: "github.com/octocat" } }));
    expect(parsed.links).toEqual({ github: "https://github.com/octocat" });
    expect(ProfileSchema.safeParse(seeker({ links: { dribbble: "dribbble.com/jane" } })).success).toBe(false);
  });

  it("rejects the old v1 profile shape", () => {
    const old = { role: "seeker", roleFamily: "engineering", skills: ["react", "go", "sql"], experienceBand: "2_5", location: "eu", relocation: "yes", workAuthorization: "needs_sponsorship", salaryBand: "90k_120k", talkAbout: "hi" };
    expect(ProfileSchema.safeParse(old).success).toBe(false);
  });
});
