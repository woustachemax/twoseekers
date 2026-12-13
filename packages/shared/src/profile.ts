import { z } from "zod";
import { COUNTRIES } from "./countries";
import { RecruiterLinksSchema, SeekerLinksSchema, linkFieldsFor, type LinkFieldId } from "./links";
import {
  ANY_FAMILY,
  EXPERIENCE_BANDS,
  LOCATION_POLICIES,
  MAX_OPEN_FAMILIES,
  OPEN_TO_REMOTE_OPTIONS,
  ROLE_FAMILIES,
  SPONSORSHIP_OPTIONS,
  ids,
} from "./options";
import { findBand } from "./pay";
import { isFamilySkill, resolveSkillInput, type SkillScope } from "./skills";

export const MAX_SKILLS = 5;
export const ONE_LINE_MAX = 140;
export const FIRST_NAME_MAX = 40;
export const COMPANY_NAME_MAX = 80;
export const ROLE_TITLE_MAX = 80;

const countryId = z.enum(ids(COUNTRIES));

const unique = <T extends z.ZodType>(item: T) =>
  z.array(item).refine((list) => new Set(list).size === list.length, "Items must be unique");

const skills = (min: number) => unique(z.string()).check(z.minLength(min), z.maxLength(MAX_SKILLS));

function checkSkills(family: SkillScope, list: string[], path: string, ctx: z.RefinementCtx) {
  let outside = 0;
  list.forEach((value, i) => {
    if (isFamilySkill(family, value)) return;
    const resolved = resolveSkillInput(value, family);
    if (!resolved.ok || resolved.value !== value) {
      ctx.addIssue({ code: "custom", path: [path, i], message: resolved.ok ? "Use the normalized skill" : resolved.error });
      return;
    }
    outside += 1;
  });
  if (outside > 1) ctx.addIssue({ code: "custom", path: [path], message: "Only one custom skill is allowed" });
}

const shortText = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Required")
    .max(max)
    .refine((s) => !/[\r\n]/.test(s), "Keep it to one line");

const oneLine = z
  .string()
  .trim()
  .min(1, "Required")
  .max(ONE_LINE_MAX)
  .refine((s) => !/[\r\n]/.test(s), "Keep it to one line");

export const SeekerProfileSchema = z
  .object({
    role: z.literal("seeker"),
    roleFamily: z.enum(ids(ROLE_FAMILIES)),
    skills: skills(3),
    experienceBand: z.enum(ids(EXPERIENCE_BANDS)),
    basedIn: countryId,
    targetCountry: countryId,
    openToRemote: z.enum(ids(OPEN_TO_REMOTE_OPTIONS)),
    authorizedCountries: unique(countryId),
    salaryBand: z.string(),
    talkAbout: oneLine,
    firstName: shortText(FIRST_NAME_MAX).optional(),
    links: SeekerLinksSchema.default({}),
  })
  .superRefine((p, ctx) => {
    checkSkills(p.roleFamily, p.skills, "skills", ctx);
    if (!findBand(p.targetCountry, p.salaryBand)) {
      ctx.addIssue({ code: "custom", path: ["salaryBand"], message: "Pick a band for the country you want to work in" });
    }
    const allowed = new Set(linkFieldsFor("seeker", p.roleFamily));
    for (const key of Object.keys(p.links) as LinkFieldId[]) {
      if (!allowed.has(key)) ctx.addIssue({ code: "custom", path: ["links", key], message: "Not used for this role family" });
    }
  });

const recruiterBase = {
  role: z.literal("recruiter"),
  experienceBand: z.enum(ids(EXPERIENCE_BANDS)),
  roleCountry: countryId,
  locationPolicy: z.enum(ids(LOCATION_POLICIES)),
  sponsorship: z.enum(ids(SPONSORSHIP_OPTIONS)),
  compBand: z.string(),
  companyName: shortText(COMPANY_NAME_MAX),
  pitch: oneLine,
  links: RecruiterLinksSchema.default({}),
};

function checkCompBand(p: { roleCountry: z.infer<typeof countryId>; compBand: string }, ctx: z.RefinementCtx) {
  if (!findBand(p.roleCountry, p.compBand)) {
    ctx.addIssue({ code: "custom", path: ["compBand"], message: "Pick a band for the role country" });
  }
}

const openFamilies = z
  .array(z.enum([...ids(ROLE_FAMILIES), ANY_FAMILY]))
  .min(1)
  .refine((list) => new Set(list).size === list.length, "Items must be unique")
  .refine((list) => !list.includes(ANY_FAMILY) || list.length === 1, "Any cannot be combined with other families")
  .refine((list) => list.length <= MAX_OPEN_FAMILIES, `Pick up to ${MAX_OPEN_FAMILIES} families`);

export const RoleRecruiterProfileSchema = z
  .object({
    ...recruiterBase,
    hiringMode: z.literal("role"),
    roleFamily: z.enum(ids(ROLE_FAMILIES)),
    mustHaveSkills: skills(1),
    roleTitle: shortText(ROLE_TITLE_MAX),
  })
  .superRefine((p, ctx) => {
    checkSkills(p.roleFamily, p.mustHaveSkills, "mustHaveSkills", ctx);
    checkCompBand(p, ctx);
  });

export const WildcardRecruiterProfileSchema = z
  .object({
    ...recruiterBase,
    hiringMode: z.literal("wildcard"),
    openFamilies,
    wildcardSkills: skills(1),
    roleTitle: shortText(ROLE_TITLE_MAX).optional(),
  })
  .superRefine((p, ctx) => {
    checkSkills("all", p.wildcardSkills, "wildcardSkills", ctx);
    checkCompBand(p, ctx);
  });

export const RecruiterProfileSchema = z.discriminatedUnion("hiringMode", [
  RoleRecruiterProfileSchema,
  WildcardRecruiterProfileSchema,
]);

function withDefaultHiringMode(input: unknown) {
  if (input && typeof input === "object" && (input as { role?: unknown }).role === "recruiter" && !("hiringMode" in input)) {
    return { ...input, hiringMode: "role" };
  }
  return input;
}

export const ProfileSchema = z.preprocess(
  withDefaultHiringMode,
  z.discriminatedUnion("role", [SeekerProfileSchema, RecruiterProfileSchema]),
);

export type SeekerProfile = z.infer<typeof SeekerProfileSchema>;
export type RoleRecruiterProfile = z.infer<typeof RoleRecruiterProfileSchema>;
export type WildcardRecruiterProfile = z.infer<typeof WildcardRecruiterProfileSchema>;
export type RecruiterProfile = z.infer<typeof RecruiterProfileSchema>;
export type HiringMode = RecruiterProfile["hiringMode"];

export function recruiterSkills(r: RecruiterProfile): string[] {
  return r.hiringMode === "wildcard" ? r.wildcardSkills : r.mustHaveSkills;
}
export type Profile = z.infer<typeof ProfileSchema>;
export type ProfileRole = Profile["role"];
