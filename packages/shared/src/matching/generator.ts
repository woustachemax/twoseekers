import type { CountryId } from "../countries";
import { ANY_FAMILY, EXPERIENCE_BANDS, ROLE_FAMILIES, type RoleFamilyId } from "../options";
import { bandsFor } from "../pay";
import { SKILLS_BY_FAMILY, skillOptionsFor } from "../skills";
import type { RoleRecruiterProfile, SeekerProfile, WildcardRecruiterProfile } from "../profile";

export function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(list: readonly T[]) => list[Math.floor(next() * list.length)];
  const weighted = <T>(entries: readonly (readonly [T, number])[]) => {
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let roll = next() * total;
    for (const [value, w] of entries) {
      roll -= w;
      if (roll < 0) return value;
    }
    return entries[entries.length - 1][0];
  };
  const sample = <T>(list: readonly T[], k: number) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, Math.min(k, copy.length));
  };
  const chance = (p: number) => next() < p;
  return { next, int, pick, weighted, sample, chance };
}

type Rng = ReturnType<typeof createRng>;

const ROLE_FAMILY_WEIGHTS: [RoleFamilyId, number][] = [
  ["engineering", 22],
  ["data", 12],
  ["design", 8],
  ["product", 8],
  ["marketing", 9],
  ["sales", 9],
  ["finance", 7],
  ["operations", 6],
  ["people", 5],
  ["content", 5],
  ["customer_success", 6],
  ["other", 3],
];


const HOME_WEIGHTS: [CountryId, number][] = [
  ["in", 22], ["us", 18], ["gb", 10], ["de", 8], ["ca", 7], ["au", 6], ["nl", 5], ["sg", 5],
  ["ae", 4], ["ch", 3], ["dk", 3], ["fi", 3], ["hk", 3], ["other", 3],
];

const DESTINATION_WEIGHTS: [CountryId, number][] = [
  ["us", 20], ["gb", 14], ["de", 12], ["nl", 10], ["ca", 10], ["sg", 8], ["au", 8], ["ae", 8], ["ch", 5], ["dk", 3], ["hk", 2],
];

const ROLE_COUNTRY_WEIGHTS: [CountryId, number][] = [
  ["us", 20], ["in", 18], ["gb", 10], ["de", 8], ["nl", 6], ["ca", 6], ["sg", 6], ["au", 6], ["ae", 5],
  ["ch", 4], ["dk", 3], ["fi", 3], ["hk", 3], ["other", 2],
];

const EXPERIENCE_WEIGHTS = EXPERIENCE_BANDS.map((b, i) => [b.id, [20, 30, 25, 15, 10][i]] as const);

const EU: CountryId[] = ["de", "nl", "fi", "dk"];

const TALK_ABOUT = [
  "Looking for a team that ships fast",
  "Want to move into a bigger scope role",
  "Exploring a switch to a product company",
  "Curious about teams hiring for growth",
  "Want to talk about remote friendly teams",
  "Looking for a mentor heavy environment",
  "Open to early stage startups",
  "Want a role with clear ownership",
];

const PITCHES = [
  "Series B company building its first platform team",
  "Profitable scale up hiring a founding member of a new team",
  "Remote first company with a strong async culture",
  "Fast growing marketplace expanding into new regions",
  "Established company modernising its core product",
  "Seed stage startup backed by top tier investors",
  "Public company opening a new hub",
  "Mission driven team working on climate tech",
];

const FIRST_NAMES = [
  "Aarav", "Priya", "Sam", "Maya", "Lukas", "Sofia", "Wei", "Amara", "Noah", "Ines",
  "Kenji", "Zara", "Omar", "Elin", "Diego", "Hana", "Ravi", "Lea", "Tom", "Anya",
];

const COMPANIES = [
  "Northwind Labs", "Bluefin Systems", "Quarry Health", "Lumen Pay", "Kestrel Logistics",
  "Orchard Analytics", "Tidewater Energy", "Pinecone Studio", "Halcyon Bank", "Mosaic Learning",
  "Brightloop", "Cobalt Robotics", "Fernhill Retail", "Atlas Mobility", "Sable Security",
];

const TITLES: Record<RoleFamilyId, string[]> = {
  engineering: ["Software Engineer", "Backend Engineer", "Platform Engineer", "Frontend Engineer"],
  data: ["Data Scientist", "ML Engineer", "Analytics Engineer", "Data Engineer"],
  design: ["Product Designer", "UX Researcher", "Brand Designer"],
  product: ["Product Manager", "Technical Product Manager"],
  marketing: ["Growth Marketer", "Content Lead", "Performance Marketing Manager"],
  sales: ["Account Executive", "Sales Manager"],
  customer_success: ["Customer Success Manager", "Onboarding Specialist"],
  operations: ["Operations Manager", "Program Manager"],
  finance: ["Financial Analyst", "FP&A Manager"],
  people: ["Recruiter", "People Partner"],
  content: ["Content Writer", "Communications Manager", "Editor"],
  other: ["Generalist", "Office Manager", "Coordinator"],
};

const SENIORITY_PREFIX = ["Junior ", "", "Senior ", "Staff ", "Principal "];

function bandFor(rng: Rng, country: CountryId, experienceBand: string) {
  const bands = bandsFor(country);
  const level = EXPERIENCE_BANDS.findIndex((b) => b.id === experienceBand) / (EXPERIENCE_BANDS.length - 1);
  const base = Math.round(level * (bands.length - 2)) + rng.int(-1, 1);
  return bands[Math.max(0, Math.min(bands.length - 1, base))].id;
}

function seekerProfile(rng: Rng, nameRng: Rng): SeekerProfile {
  const roleFamily = rng.weighted(ROLE_FAMILY_WEIGHTS);
  const experienceBand = rng.weighted(EXPERIENCE_WEIGHTS);
  const basedIn = rng.weighted(HOME_WEIGHTS);
  const targetCountry = rng.chance(0.65) ? basedIn : rng.weighted(DESTINATION_WEIGHTS);
  const authorized = new Set<CountryId>();
  if (rng.chance(0.95)) authorized.add(basedIn);
  if (EU.includes(basedIn) && rng.chance(0.8)) EU.forEach((c) => authorized.add(c));
  if (rng.chance(0.1)) authorized.add(rng.weighted(DESTINATION_WEIGHTS));
  return {
    role: "seeker",
    roleFamily,
    skills: rng.sample(SKILLS_BY_FAMILY[roleFamily], rng.int(3, 5)),
    experienceBand,
    basedIn,
    targetCountry,
    openToRemote: rng.chance(0.7) ? "yes" : "no",
    authorizedCountries: [...authorized],
    salaryBand: bandFor(rng, targetCountry, experienceBand),
    talkAbout: rng.pick(TALK_ABOUT),
    ...(nameRng.chance(0.6) ? { firstName: nameRng.pick(FIRST_NAMES) } : {}),
    links: {},
  };
}

function recruiterProfile(rng: Rng, nameRng: Rng): RoleRecruiterProfile {
  const roleFamily = rng.weighted(ROLE_FAMILY_WEIGHTS);
  const experienceBand = rng.weighted(EXPERIENCE_WEIGHTS);
  const roleCountry = rng.weighted(ROLE_COUNTRY_WEIGHTS);
  return {
    role: "recruiter",
    hiringMode: "role",
    roleFamily,
    mustHaveSkills: rng.sample(SKILLS_BY_FAMILY[roleFamily], rng.weighted([[1, 1], [2, 3], [3, 4], [4, 2]] as const)),
    experienceBand,
    roleCountry,
    locationPolicy: rng.weighted([["remote", 30], ["hybrid", 45], ["onsite", 25]] as const),
    sponsorship: rng.chance(0.3) ? "yes" : "no",
    compBand: bandFor(rng, roleCountry, experienceBand),
    companyName: nameRng.pick(COMPANIES),
    roleTitle: `${SENIORITY_PREFIX[EXPERIENCE_BANDS.findIndex((b) => b.id === experienceBand)]}${nameRng.pick(TITLES[roleFamily])}`,
    pitch: rng.pick(PITCHES),
    links: {},
  };
}

const WILDCARD_PITCHES = [
  "Sharp people who want to build something new",
  "Curious generalists for a fast growing team",
  "Builders who like owning problems end to end",
  "People who can turn messy data into decisions",
];

export const WILDCARD_EVERY = 5;

function toWildcard(rng: Rng, base: RoleRecruiterProfile, any: boolean): WildcardRecruiterProfile {
  const { roleFamily, mustHaveSkills: _skills, roleTitle, hiringMode: _mode, ...rest } = base;
  const others = ROLE_FAMILIES.map((f) => f.id).filter((id) => id !== roleFamily);
  const families: RoleFamilyId[] = [roleFamily, ...rng.sample(others, rng.int(1, 3))];
  const pool = any ? skillOptionsFor("all").map((o) => o.id) : [...new Set(families.flatMap((f) => SKILLS_BY_FAMILY[f]))];
  return {
    ...rest,
    hiringMode: "wildcard",
    openFamilies: any ? [ANY_FAMILY] : families,
    wildcardSkills: rng.sample(pool, rng.int(2, 5)),
    ...(rng.chance(0.5) ? { roleTitle } : {}),
    pitch: rng.pick(WILDCARD_PITCHES),
  };
}

export const DEFAULT_SEED = 42;
export const DEFAULT_COUNT = 40;

export function generateProfiles(seed = DEFAULT_SEED, count = DEFAULT_COUNT) {
  const seekerRng = createRng(seed);
  const recruiterRng = createRng(seed ^ 0x5bd1e995);
  const nameRng = createRng(seed ^ 0x27d4eb2f);
  const wildRng = createRng(seed ^ 0x165667b1);
  const seekers = Array.from({ length: count }, () => seekerProfile(seekerRng, nameRng));
  let wildcards = 0;
  const recruiters = Array.from({ length: count }, (_, i) => {
    const base = recruiterProfile(recruiterRng, nameRng);
    if (i % WILDCARD_EVERY !== 2) return base;
    const any = wildcards % 3 === 0;
    wildcards += 1;
    return toWildcard(wildRng, base, any);
  });
  return { seekers, recruiters };
}
