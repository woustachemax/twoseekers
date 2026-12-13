import { describe, expect, it } from "vitest";
import { CHEMISTRY, SPARK_UNLOCK_MS, chemistryBreakdown, computeChemistry, sparkUnlocked, type ChemistryMessage } from "../src";

const long = "this is a thoughtful message with real content";
function convo(count: number, opts: { gapMs?: number; text?: string; oneSided?: boolean } = {}): ChemistryMessage[] {
  return Array.from({ length: count }, (_, i) => ({
    from: (opts.oneSided ? 0 : i % 2) as 0 | 1,
    text: opts.text ?? long,
    at: i * (opts.gapMs ?? 10_000),
  }));
}

describe("chemistry meter", () => {
  it("starts at zero", () => {
    expect(computeChemistry([])).toBe(0);
  });

  it("keeps the weights summing to 100", () => {
    const w = CHEMISTRY.weights;
    expect(w.volume + w.balance + w.substance + w.responsiveness).toBe(100);
  });

  it("grows with the number of messages", () => {
    expect(computeChemistry(convo(4))).toBeLessThan(computeChemistry(convo(10)));
    expect(computeChemistry(convo(10))).toBeLessThan(computeChemistry(convo(20)));
    expect(computeChemistry(convo(20))).toBe(100);
  });

  it("does not reach 60 after only a few messages", () => {
    expect(computeChemistry(convo(4))).toBeLessThan(60);
  });

  it("reaches 60 after about eight good messages", () => {
    expect(computeChemistry(convo(8))).toBeGreaterThanOrEqual(60);
  });

  it("rewards balance between the two sides", () => {
    expect(chemistryBreakdown(convo(10, { oneSided: true })).balance).toBe(0);
    expect(computeChemistry(convo(10, { oneSided: true }))).toBeLessThan(computeChemistry(convo(10)));
  });

  it("rewards messages longer than a few words", () => {
    expect(computeChemistry(convo(10, { text: "ok cool" }))).toBeLessThan(computeChemistry(convo(10)));
  });

  it("rewards replies within about a minute", () => {
    expect(chemistryBreakdown(convo(10, { gapMs: 2 * 60_000 })).responsiveness).toBe(0);
    expect(chemistryBreakdown(convo(10, { gapMs: 30_000 })).responsiveness).toBe(CHEMISTRY.weights.responsiveness);
  });
});

describe("spark unlock", () => {
  it("needs both 60 chemistry and 3 minutes", () => {
    expect(sparkUnlocked(60, SPARK_UNLOCK_MS)).toBe(true);
    expect(sparkUnlocked(59, SPARK_UNLOCK_MS)).toBe(false);
    expect(sparkUnlocked(95, SPARK_UNLOCK_MS - 1)).toBe(false);
  });
});
