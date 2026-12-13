import { EXPERIENCE_BANDS } from "../options";
import type { SkillId } from "../skills";
import { recruiterSkills, type RecruiterProfile, type SeekerProfile } from "../profile";

export const WEIGHTS = { mustHave: 70, extraOverlap: 15, seniority: 15 } as const;

export type ScoreBreakdown = { mustHave: number; extraOverlap: number; seniority: number };

export type Score = { score: number; breakdown: ScoreBreakdown; sharedSkills: SkillId[] };

const bandIndex = (id: string) => EXPERIENCE_BANDS.findIndex((b) => b.id === id);

export function sharedSkills(s: SeekerProfile, r: RecruiterProfile): SkillId[] {
  const have = new Set<string>(s.skills);
  return recruiterSkills(r).filter((id) => have.has(id));
}

export function seniorityProximity(s: SeekerProfile, r: RecruiterProfile) {
  const distance = Math.abs(bandIndex(s.experienceBand) - bandIndex(r.experienceBand));
  return 1 - distance / (EXPERIENCE_BANDS.length - 1);
}

export function scorePair(s: SeekerProfile, r: RecruiterProfile): Score {
  const shared = sharedSkills(s, r);
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const breakdown = {
    mustHave: round1(WEIGHTS.mustHave * (shared.length / recruiterSkills(r).length)),
    extraOverlap: round1(WEIGHTS.extraOverlap * (shared.length / s.skills.length)),
    seniority: round1(WEIGHTS.seniority * seniorityProximity(s, r)),
  };
  const score = Math.round(breakdown.mustHave + breakdown.extraOverlap + breakdown.seniority);
  return { score: Math.min(100, Math.max(0, score)), breakdown, sharedSkills: shared };
}
