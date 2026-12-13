import { describe, expect, it } from "vitest";
import { MATCH_RELAX_AFTER_MS, findPairings, minScoreFor, pairKey, type Waiting } from "../src";
import { recruiter, seeker } from "./fixtures";

const now = 1_000_000;
const w = (id: string, profile: Waiting["profile"], waitedMs = 0, sessionId = id): Waiting => ({ id, sessionId, profile, joinedAt: now - waitedMs });

describe("score threshold", () => {
  it("relaxes after 20 seconds", () => {
    expect(minScoreFor(MATCH_RELAX_AFTER_MS - 1)).toBe(50);
    expect(minScoreFor(MATCH_RELAX_AFTER_MS)).toBe(0);
  });

  it("holds a weak pair until the threshold relaxes", () => {
    const weak = recruiter({ mustHaveSkills: ["go"], experienceBand: "12_plus" });
    expect(findPairings([w("s", seeker()), w("r", weak)], now)).toEqual([]);
    expect(findPairings([w("s", seeker(), 21_000), w("r", weak)], now)).toEqual([
      { seekerId: "s", recruiterId: "r", score: 8, sharedSkills: [] },
    ]);
  });

  it("never relaxes hard filters", () => {
    const otherFamily = recruiter({ roleFamily: "data", mustHaveSkills: ["sql"] });
    expect(findPairings([w("s", seeker(), 10 * 60_000), w("r", otherFamily, 10 * 60_000)], now)).toEqual([]);
  });
});

describe("pairing", () => {
  it("pairs a good match straight away", () => {
    expect(findPairings([w("s", seeker()), w("r", recruiter())], now)).toEqual([
      { seekerId: "s", recruiterId: "r", score: 95, sharedSkills: ["typescript", "react"] },
    ]);
  });

  it("never pairs two connections from the same session", () => {
    expect(findPairings([w("s", seeker(), 0, "same"), w("r", recruiter(), 0, "same")], now)).toEqual([]);
  });

  it("skips pairs the caller wants to avoid, such as a recent skip", () => {
    const recent = new Set([pairKey("s", "r")]);
    expect(findPairings([w("s", seeker()), w("r", recruiter())], now, (a, b) => recent.has(pairKey(a, b)))).toEqual([]);
  });

  it("serves the longest waiting seeker first and uses each recruiter once", () => {
    const pairs = findPairings([w("new", seeker(), 1000), w("old", seeker(), 5000), w("r", recruiter())], now);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].seekerId).toBe("old");
  });

  it("picks the best scoring recruiter for a seeker", () => {
    const pairs = findPairings(
      [w("s", seeker()), w("weak", recruiter({ mustHaveSkills: ["typescript", "go"] }), 9000), w("strong", recruiter())],
      now,
    );
    expect(pairs).toEqual([expect.objectContaining({ seekerId: "s", recruiterId: "strong" })]);
  });
});
