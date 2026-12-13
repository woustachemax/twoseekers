import {
  ANY_FAMILY,
  COMPANY_NAME_MAX,
  HIRING_MODES,
  MAX_OPEN_FAMILIES,
  OPEN_FAMILY_OPTIONS,
  COUNTRIES,
  FIRST_NAME_MAX,
  ROLE_TITLE_MAX,
  EXPERIENCE_BANDS,
  LOCATION_POLICIES,
  ONE_LINE_MAX,
  OPEN_TO_REMOTE_OPTIONS,
  ROLE_FAMILIES,
  SPONSORSHIP_OPTIONS,
  bandsFor,
  linkFieldsFor,
  type CountryId,
  type LinkFieldId,
  type Option,
  type ProfileRole,
  type RoleFamilyId,
  type SkillScope,
} from "@two-seekers/shared";

export type DraftValue = string | string[] | Partial<Record<LinkFieldId, string>> | undefined;
export type Draft = Record<string, DraftValue>;

type Base = { key: string; title: string; hint?: string; when?: (draft: Draft) => boolean };

export type Step =
  | (Base & { kind: "single"; options: (draft: Draft) => readonly Option[]; private?: boolean; clears?: string[] })
  | (Base & { kind: "multi"; options: readonly Option[]; min?: number; max?: number; exclusive?: string; emptyLabel?: string })
  | (Base & { kind: "skills"; min: number; scope: (draft: Draft) => SkillScope })
  | (Base & {
      kind: "text";
      placeholder: string;
      maxLength: number;
      optional?: boolean | ((draft: Draft) => boolean);
      private?: boolean;
    })
  | (Base & { kind: "links"; fields: (draft: Draft) => LinkFieldId[] });

const fixed = (options: readonly Option[]) => () => options;
const countryBands = (key: string) => (draft: Draft) =>
  typeof draft[key] === "string" ? bandsFor(draft[key] as CountryId) : [];
const roleFamily = (draft: Draft) => draft.roleFamily as RoleFamilyId | undefined;
const ownFamily = (draft: Draft): SkillScope => (draft.roleFamily as RoleFamilyId) ?? "other";
const isWildcard = (draft: Draft) => draft.hiringMode === "wildcard";
const isOneRole = (draft: Draft) => draft.hiringMode !== "wildcard";

export const STEPS: Record<ProfileRole, Step[]> = {
  seeker: [
    {
      key: "roleFamily",
      kind: "single",
      title: "What kind of role are you after?",
      options: fixed(ROLE_FAMILIES),
      clears: ["skills"],
    },
    {
      key: "skills",
      kind: "skills",
      title: "Pick your top skills",
      hint: "Choose 3 to 5. Search, or type one skill of your own.",
      min: 3,
      scope: ownFamily,
    },
    { key: "experienceBand", kind: "single", title: "How much experience do you have?", options: fixed(EXPERIENCE_BANDS) },
    { key: "basedIn", kind: "single", title: "Which country are you based in?", options: fixed(COUNTRIES) },
    {
      key: "targetCountry",
      kind: "single",
      title: "Which country do you want to work in?",
      options: fixed(COUNTRIES),
      clears: ["salaryBand"],
    },
    { key: "openToRemote", kind: "single", title: "Are you open to remote roles?", options: fixed(OPEN_TO_REMOTE_OPTIONS) },
    {
      key: "authorizedCountries",
      kind: "multi",
      title: "Where can you work without sponsorship?",
      hint: "Pick every country that applies. Leave it empty if you need sponsorship everywhere.",
      options: COUNTRIES,
      emptyLabel: "I need sponsorship everywhere",
    },
    {
      key: "salaryBand",
      kind: "single",
      title: "What base salary are you targeting?",
      hint: "In the currency of the country you want to work in. Used for matching only, never shown to the recruiter.",
      options: countryBands("targetCountry"),
      private: true,
    },
    {
      key: "talkAbout",
      kind: "text",
      title: "What do you want to talk about?",
      hint: "One line.",
      placeholder: "Moving from agency work into a product team",
      maxLength: ONE_LINE_MAX,
    },
    {
      key: "firstName",
      kind: "text",
      title: "Your first name",
      hint: "Optional and private. Only shown after you both press Spark.",
      placeholder: "Priya",
      maxLength: FIRST_NAME_MAX,
      optional: true,
      private: true,
    },
    {
      key: "links",
      kind: "links",
      title: "Add your links",
      hint: "All optional. Links stay private and are only shared if you both press Share.",
      fields: (draft) => linkFieldsFor("seeker", roleFamily(draft)),
    },
  ],
  recruiter: [
    {
      key: "hiringMode",
      kind: "single",
      title: "How are you hiring?",
      options: fixed(HIRING_MODES),
      clears: ["roleFamily", "mustHaveSkills", "openFamilies", "wildcardSkills"],
    },
    {
      key: "roleFamily",
      kind: "single",
      title: "What kind of role are you hiring for?",
      options: fixed(ROLE_FAMILIES),
      clears: ["mustHaveSkills"],
      when: isOneRole,
    },
    {
      key: "mustHaveSkills",
      kind: "skills",
      title: "Pick the must-have skills",
      hint: "Up to 5. Search, or type one skill of your own.",
      min: 1,
      scope: ownFamily,
      when: isOneRole,
    },
    {
      key: "openFamilies",
      kind: "multi",
      title: "Which kinds of roles are you open to?",
      hint: `Up to ${MAX_OPEN_FAMILIES}, or Any.`,
      options: OPEN_FAMILY_OPTIONS,
      min: 1,
      max: MAX_OPEN_FAMILIES,
      exclusive: ANY_FAMILY,
      when: isWildcard,
    },
    {
      key: "wildcardSkills",
      kind: "skills",
      title: "What skills catch your eye?",
      hint: "Up to 5 from any field. Search, or type one of your own.",
      min: 1,
      scope: () => "all",
      when: isWildcard,
    },
    {
      key: "pitch",
      kind: "text",
      title: "Who are you looking for?",
      hint: "One line.",
      placeholder: "Curious builders who like owning problems end to end",
      maxLength: ONE_LINE_MAX,
      when: isWildcard,
    },
    {
      key: "experienceBand",
      kind: "single",
      title: "What experience level are you hiring for?",
      options: fixed(EXPERIENCE_BANDS),
    },
    {
      key: "roleCountry",
      kind: "single",
      title: "Which country is the role based in?",
      options: fixed(COUNTRIES),
      clears: ["compBand"],
    },
    { key: "locationPolicy", kind: "single", title: "What is the location policy?", options: fixed(LOCATION_POLICIES) },
    { key: "sponsorship", kind: "single", title: "Do you offer visa sponsorship?", options: fixed(SPONSORSHIP_OPTIONS) },
    {
      key: "compBand",
      kind: "single",
      title: "What is the base comp band?",
      hint: "In the currency of the role country. Used for matching only, never shown to the job seeker.",
      options: countryBands("roleCountry"),
      private: true,
    },
    {
      key: "companyName",
      kind: "text",
      title: "Company name",
      hint: "Private. Only shown after you both press Spark, and blocked in chat until then.",
      placeholder: "Northwind Labs",
      maxLength: COMPANY_NAME_MAX,
      private: true,
    },
    {
      key: "roleTitle",
      kind: "text",
      title: "Role title",
      hint: "Private. Only shown after you both press Spark.",
      placeholder: "Senior Platform Engineer",
      maxLength: ROLE_TITLE_MAX,
      private: true,
      optional: isWildcard,
    },
    {
      key: "pitch",
      kind: "text",
      title: "Your one line pitch",
      hint: "One line.",
      placeholder: "Series B fintech hiring its first platform team",
      maxLength: ONE_LINE_MAX,
      when: isOneRole,
    },
    {
      key: "links",
      kind: "links",
      title: "Add your links",
      hint: "All optional. Links stay private and are only shared if you both press Share.",
      fields: () => linkFieldsFor("recruiter", undefined),
    },
  ],
};

const stepKeys = new Set(Object.values(STEPS).flat().map((s) => s.key));

export function visibleSteps(role: ProfileRole, draft: Draft) {
  return STEPS[role].filter((s) => !s.when || s.when(draft));
}

export function isOptional(step: Extract<Step, { kind: "text" }>, draft: Draft) {
  return typeof step.optional === "function" ? step.optional(draft) : Boolean(step.optional);
}

export function isStepAnswered(step: Step, draft: Draft) {
  const value = draft[step.key];
  if (step.kind === "links") return true;
  if (step.kind === "multi") return !step.min || (Array.isArray(value) && value.length >= step.min);
  if (step.kind === "skills") return Array.isArray(value) && value.length >= step.min;
  if (step.kind === "text") return isOptional(step, draft) || (typeof value === "string" && value.trim().length > 0);
  return typeof value === "string" && step.options(draft).some((o) => o.id === value);
}

export function toProfileInput(role: ProfileRole, draft: Draft) {
  const links = (draft.links ?? {}) as Partial<Record<LinkFieldId, string>>;
  const allowed = new Set(linkFieldsFor(role, roleFamily(draft)));
  const keptLinks = Object.fromEntries(Object.entries(links).filter(([k, v]) => allowed.has(k as LinkFieldId) && v));
  const firstName = typeof draft.firstName === "string" ? draft.firstName.trim() : "";
  const roleTitle = typeof draft.roleTitle === "string" ? draft.roleTitle.trim() : "";
  const visible = new Set(visibleSteps(role, draft).map((s) => s.key));
  const rest = Object.fromEntries(
    Object.entries(draft).filter(([k]) => k !== "firstName" && k !== "roleTitle" && (visible.has(k) || !stepKeys.has(k))),
  );
  return {
    ...rest,
    ...(role === "seeker" && firstName ? { firstName } : {}),
    ...(role === "recruiter" && roleTitle ? { roleTitle } : {}),
    ...(role === "recruiter" ? { hiringMode: draft.hiringMode ?? "role" } : {}),
    role,
    ...(role === "seeker" ? { authorizedCountries: draft.authorizedCountries ?? [] } : {}),
    links: keptLinks,
  };
}
