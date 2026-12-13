import { evaluatePair } from "../matching/rank";
import type { Profile, RecruiterProfile, SeekerProfile } from "../profile";
import { MATCH_MIN_SCORE, MATCH_RELAX_AFTER_MS, MATCH_RELAXED_MIN_SCORE } from "./constants";

export type Waiting = { id: string; sessionId: string; profile: Profile; joinedAt: number };

export type Pairing = {
  seekerId: string;
  recruiterId: string;
  score: number;
  sharedSkills: string[];
};

export function minScoreFor(waitedMs: number) {
  return waitedMs >= MATCH_RELAX_AFTER_MS ? MATCH_RELAXED_MIN_SCORE : MATCH_MIN_SCORE;
}

export function pairKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function findPairings(waiting: Waiting[], now: number, avoid: (a: string, b: string) => boolean = () => false): Pairing[] {
  const byAge = [...waiting].sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  const seekers = byAge.filter((w) => w.profile.role === "seeker");
  const recruiters = byAge.filter((w) => w.profile.role === "recruiter");
  const taken = new Set<string>();
  const pairings: Pairing[] = [];

  for (const s of seekers) {
    let best: Pairing | null = null;
    let bestJoined = Infinity;
    for (const r of recruiters) {
      if (taken.has(r.id) || s.sessionId === r.sessionId || avoid(s.sessionId, r.sessionId)) continue;
      const result = evaluatePair(s.profile as SeekerProfile, r.profile as RecruiterProfile);
      if (!result.passed) continue;
      const waited = now - Math.min(s.joinedAt, r.joinedAt);
      if (result.score < minScoreFor(waited)) continue;
      if (!best || result.score > best.score || (result.score === best.score && r.joinedAt < bestJoined)) {
        best = { seekerId: s.id, recruiterId: r.id, score: result.score, sharedSkills: result.sharedSkills };
        bestJoined = r.joinedAt;
      }
    }
    if (best) {
      taken.add(best.recruiterId);
      pairings.push(best);
    }
  }
  return pairings;
}
