export type Option<Id extends string = string> = { id: Id; label: string; sublabel?: string };

export const ROLE_FAMILIES = [
  { id: "engineering", label: "Software engineering" },
  { id: "data", label: "Data & ML" },
  { id: "design", label: "Design" },
  { id: "product", label: "Product management" },
  { id: "marketing", label: "Marketing" },
  { id: "sales", label: "Sales & business development" },
  { id: "finance", label: "Finance & accounting" },
  { id: "operations", label: "Operations & supply chain" },
  { id: "people", label: "People & HR" },
  { id: "content", label: "Content & communications" },
  { id: "customer_success", label: "Customer success & support" },
  { id: "other", label: "Other" },
] as const satisfies readonly Option[];

export const HIRING_MODES = [
  { id: "role", label: "Hiring for one role" },
  { id: "wildcard", label: "Looking for the right people" },
] as const satisfies readonly Option[];

export const ANY_FAMILY = "any";

export const OPEN_FAMILY_OPTIONS = [
  ...ROLE_FAMILIES,
  { id: ANY_FAMILY, label: "Any" },
] as const satisfies readonly Option[];

export const MAX_OPEN_FAMILIES = 4;

export const OPEN_ACROSS_ROLES = "open";

export const OPEN_ACROSS_ROLES_LABEL = "Open across roles";

export function familyLabel(id: string) {
  if (id === OPEN_ACROSS_ROLES) return OPEN_ACROSS_ROLES_LABEL;
  if (id === ANY_FAMILY) return "Any";
  return ROLE_FAMILIES.find((f) => f.id === id)?.label ?? id;
}

export const EXPERIENCE_BANDS = [
  { id: "0_2", label: "0–2 years" },
  { id: "2_5", label: "2–5 years" },
  { id: "5_8", label: "5–8 years" },
  { id: "8_12", label: "8–12 years" },
  { id: "12_plus", label: "12+ years" },
] as const satisfies readonly Option[];

export const OPEN_TO_REMOTE_OPTIONS = [
  { id: "yes", label: "Open to remote" },
  { id: "no", label: "Not open to remote" },
] as const satisfies readonly Option[];

export const LOCATION_POLICIES = [
  { id: "remote", label: "Remote" },
  { id: "hybrid", label: "Hybrid" },
  { id: "onsite", label: "Onsite" },
] as const satisfies readonly Option[];

export const SPONSORSHIP_OPTIONS = [
  { id: "yes", label: "Sponsorship offered" },
  { id: "no", label: "No sponsorship" },
] as const satisfies readonly Option[];

export type RoleFamilyId = (typeof ROLE_FAMILIES)[number]["id"];
export type ExperienceBandId = (typeof EXPERIENCE_BANDS)[number]["id"];

export function ids<T extends readonly Option[]>(options: T) {
  return options.map((o) => o.id) as unknown as [T[number]["id"], ...T[number]["id"][]];
}

export function labelOf(options: readonly Option[], id: string) {
  return options.find((o) => o.id === id)?.label ?? id;
}
