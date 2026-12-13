import type { SkillId } from "../skills";
import type { RecruiterProfile, SeekerProfile } from "../profile";
import { FILTER_ORDER, runFilters, type FilterName, type FilterResult } from "./filters";
import { scorePair, type ScoreBreakdown } from "./score";

export type PairEvaluation =
  | {
      passed: true;
      score: number;
      breakdown: ScoreBreakdown;
      sharedSkills: SkillId[];
      reasons: FilterResult[];
    }
  | { passed: false; filters: FilterResult[]; firstFailure: FilterName };

export function evaluatePair(s: SeekerProfile, r: RecruiterProfile): PairEvaluation {
  const filters = runFilters(s, r);
  const failed = filters.find((f) => !f.pass);
  if (failed) return { passed: false, filters, firstFailure: failed.filter };
  return { passed: true, ...scorePair(s, r), reasons: filters };
}

export type RankedRecruiter = Extract<PairEvaluation, { passed: true }> & { recruiterIndex: number };

export type RankResult = {
  top: RankedRecruiter[];
  passedCount: number;
  eliminatedBy: Record<FilterName, number>;
};

export function rankRecruiters(s: SeekerProfile, recruiters: RecruiterProfile[], limit = 5): RankResult {
  const eliminatedBy = Object.fromEntries(FILTER_ORDER.map((f) => [f, 0])) as Record<FilterName, number>;
  const passed: RankedRecruiter[] = [];
  recruiters.forEach((r, recruiterIndex) => {
    const result = evaluatePair(s, r);
    if (result.passed) passed.push({ ...result, recruiterIndex });
    else eliminatedBy[result.firstFailure] += 1;
  });
  passed.sort((a, b) => b.score - a.score || a.recruiterIndex - b.recruiterIndex);
  return { top: passed.slice(0, limit), passedCount: passed.length, eliminatedBy };
}
