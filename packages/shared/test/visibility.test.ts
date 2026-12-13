import { describe, expect, it } from "vitest";
import { findBand, scorePair, visibleProfile, type Profile, type Stage } from "../src";
import { recruiter, seeker } from "./fixtures";

const s = seeker();
const r = recruiter();
const { score, sharedSkills } = scorePair(s, r);
const match = { score, sharedSkills };

function payload(subject: Profile, stage: Stage) {
  return JSON.stringify(visibleProfile(subject, match, stage));
}

function payValues(subject: Profile) {
  const band = subject.role === "seeker" ? findBand(subject.targetCountry, subject.salaryBand)! : findBand(subject.roleCountry, subject.compBand)!;
  return [band.id, band.label, String(band.min), String(band.max), subject.role === "seeker" ? subject.salaryBand : subject.compBand];
}

function linkValues(subject: Profile) {
  return Object.values(subject.links).filter(Boolean) as string[];
}

describe("stage 0", () => {
  it("shows only role family, shared skills, score and the one line", () => {
    expect(visibleProfile(r, match, 0)).toEqual({
      stage: 0,
      role: "recruiter",
      roleFamily: "engineering",
      sharedSkills: ["typescript", "react"],
      score: 95,
      oneLine: "Series B fintech hiring a platform team",
    });
    expect(Object.keys(visibleProfile(s, match, 0)).sort()).toEqual(["oneLine", "role", "roleFamily", "score", "sharedSkills", "stage"]);
  });

  it("has no company name, role title, first name, links or pay values", () => {
    const recruiterJson = payload(r, 0);
    const seekerJson = payload(s, 0);
    for (const forbidden of ["Northwind", r.roleTitle, "companyName", "roleTitle", "links", ...linkValues(r), ...payValues(r)]) {
      expect(recruiterJson).not.toContain(forbidden);
    }
    for (const forbidden of ["Priya", "firstName", "links", ...linkValues(s), ...payValues(s)]) {
      expect(seekerJson).not.toContain(forbidden);
    }
  });
});

describe("stage 1", () => {
  it("adds experience, skills, country and the private names", () => {
    expect(visibleProfile(r, match, 1)).toMatchObject({
      stage: 1,
      experienceBand: "5_8",
      skills: ["typescript", "react"],
      country: "in",
      companyName: "Northwind Labs Pvt Ltd",
      roleTitle: "Senior Platform Engineer",
    });
    expect(visibleProfile(s, match, 1)).toMatchObject({ stage: 1, skills: ["typescript", "react", "node"], country: "in", firstName: "Priya" });
  });

  it("leaves out first name when the seeker skipped it", () => {
    expect(visibleProfile(seeker({ firstName: undefined }), match, 1)).not.toHaveProperty("firstName");
  });

  it("has no links or pay values", () => {
    for (const subject of [s, r]) {
      const json = payload(subject, 1);
      for (const forbidden of ["links", ...linkValues(subject), ...payValues(subject)]) expect(json).not.toContain(forbidden);
    }
  });
});

describe("stage 2", () => {
  it("adds links but still no pay values", () => {
    expect(visibleProfile(s, match, 2).links).toEqual(s.links);
    for (const subject of [s, r]) {
      const json = payload(subject, 2);
      for (const forbidden of payValues(subject)) expect(json).not.toContain(forbidden);
      expect(json).not.toMatch(/salaryBand|compBand/);
    }
  });

  it("never copies fields that are not on the allow list", () => {
    const extra = { ...s, secret: "do-not-leak", authorizedCountries: ["us"], openToRemote: "no" } as unknown as Profile;
    const json = JSON.stringify(visibleProfile(extra, match, 2));
    expect(json).not.toContain("do-not-leak");
    expect(json).not.toContain("authorizedCountries");
    expect(json).not.toContain("openToRemote");
    expect(json).not.toContain("targetCountry");
  });
});
