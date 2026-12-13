import { Hono } from "hono";
import { cors } from "hono/cors";
import { env } from "../env";
import {
  COUNTRIES,
  DEFAULT_SEED,
  EXPERIENCE_BANDS,
  ROLE_FAMILIES,
  generateProfiles,
  labelOf,
  rankRecruiters,
  visibleProfile,
  type DebugMatchesResponse,
} from "@two-seekers/shared";

const { seekers, recruiters } = generateProfiles(DEFAULT_SEED);

const seekerOptions = seekers.map((s, index) => ({
  index,
  label: `${labelOf(ROLE_FAMILIES, s.roleFamily)}, ${labelOf(EXPERIENCE_BANDS, s.experienceBand)}, ${labelOf(COUNTRIES, s.basedIn)}`,
}));

export const debug = new Hono();

debug.use("/*", async (c, next) => {
  if (process.env.NODE_ENV === "production") return c.notFound();
  await next();
});
debug.use("/*", cors({ origin: env.allowedOrigins, allowMethods: ["GET"] }));

debug.get("/matches", (c) => {
  const raw = c.req.query("seeker") ?? "0";
  const seekerIndex = Number(raw);
  if (!/^\d+$/.test(raw) || seekerIndex >= seekers.length) {
    return c.json({ error: `seeker must be an integer from 0 to ${seekers.length - 1}` }, 400);
  }
  const seeker = seekers[seekerIndex];
  const ranked = rankRecruiters(seeker, recruiters, 5);
  const body: DebugMatchesResponse = {
    seed: DEFAULT_SEED,
    seekerIndex,
    seekers: seekerOptions,
    seeker: visibleProfile(seeker, { score: 0, sharedSkills: [] }, 1),
    totalRecruiters: recruiters.length,
    passedCount: ranked.passedCount,
    eliminatedBy: ranked.eliminatedBy,
    top: ranked.top.map((t) => ({
      ...t,
      recruiter: visibleProfile(recruiters[t.recruiterIndex], { score: t.score, sharedSkills: t.sharedSkills }, 1),
    })),
  };
  return c.json(body);
});
