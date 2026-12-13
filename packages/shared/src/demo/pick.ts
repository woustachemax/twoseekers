import { runFilters } from "../matching/filters";
import { scorePair } from "../matching/score";
import type { Profile, RecruiterProfile, SeekerProfile } from "../profile";
import { BOT_RECRUITERS, BOT_SEEKERS, type BotPersona } from "./bots";

export type DemoPick = { bot: BotPersona; score: number; sharedSkills: string[]; filtersPassed: number; allPassed: boolean };

export function pickDemoBot(human: Profile, exclude: Set<string> = new Set()): DemoPick | null {
  const pool = (human.role === "seeker" ? BOT_RECRUITERS : BOT_SEEKERS).filter((b) => !exclude.has(b.id));
  const ranked = pool.map((bot) => {
    const seeker = (human.role === "seeker" ? human : bot.profile) as SeekerProfile;
    const recruiter = (human.role === "recruiter" ? human : bot.profile) as RecruiterProfile;
    const filters = runFilters(seeker, recruiter);
    const passed = filters.filter((f) => f.pass).length;
    const { score, sharedSkills } = scorePair(seeker, recruiter);
    return { bot, score, sharedSkills, filtersPassed: passed, allPassed: passed === filters.length };
  });
  ranked.sort((a, b) => Number(b.allPassed) - Number(a.allPassed) || b.filtersPassed - a.filtersPassed || b.score - a.score || a.bot.id.localeCompare(b.bot.id));
  return ranked[0] ?? null;
}
