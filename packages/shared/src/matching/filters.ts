import { countryById } from "../countries";
import { ANY_FAMILY, ROLE_FAMILIES, labelOf } from "../options";
import { bandToUsd, findBand, type PayBand } from "../pay";
import type { RecruiterProfile, SeekerProfile } from "../profile";

export type FilterName = "roleFamily" | "location" | "sponsorship" | "comp";

export const FILTER_ORDER: FilterName[] = ["roleFamily", "location", "sponsorship", "comp"];

export type FilterResult = { filter: FilterName; pass: boolean; reason: string };

const country = (id: SeekerProfile["targetCountry"]) => countryById(id).label;

export function roleFamilyFilter(s: SeekerProfile, r: RecruiterProfile): FilterResult {
  if (r.hiringMode === "wildcard") {
    if (r.openFamilies.includes(ANY_FAMILY)) return { filter: "roleFamily", pass: true, reason: "Open across all roles" };
    const open = (r.openFamilies as string[]).includes(s.roleFamily);
    const family = labelOf(ROLE_FAMILIES, s.roleFamily);
    return {
      filter: "roleFamily",
      pass: open,
      reason: open ? `Open to ${family} people` : `Not looking for ${family} people`,
    };
  }
  const pass = s.roleFamily === r.roleFamily;
  return {
    filter: "roleFamily",
    pass,
    reason: pass ? `Both in ${labelOf(ROLE_FAMILIES, r.roleFamily)}` : "Different role families",
  };
}

export function locationFilter(s: SeekerProfile, r: RecruiterProfile): FilterResult {
  if (r.locationPolicy === "remote" && s.openToRemote === "yes") {
    return { filter: "location", pass: true, reason: "Remote role, open to remote" };
  }
  if (s.targetCountry === r.roleCountry) {
    return { filter: "location", pass: true, reason: `Role in ${country(r.roleCountry)}, where they want to work` };
  }
  return {
    filter: "location",
    pass: false,
    reason:
      r.locationPolicy === "remote"
        ? `Remote role in ${country(r.roleCountry)}, seeker not open to remote and targets ${country(s.targetCountry)}`
        : `Role in ${country(r.roleCountry)}, seeker targets ${country(s.targetCountry)}`,
  };
}

export function sponsorshipFilter(s: SeekerProfile, r: RecruiterProfile): FilterResult {
  if (r.locationPolicy === "remote") return { filter: "sponsorship", pass: true, reason: "Remote role, no visa needed" };
  if (s.authorizedCountries.includes(r.roleCountry)) {
    return { filter: "sponsorship", pass: true, reason: `Can work in ${country(r.roleCountry)} without sponsorship` };
  }
  if (r.sponsorship === "yes") return { filter: "sponsorship", pass: true, reason: "Sponsorship offered" };
  return { filter: "sponsorship", pass: false, reason: `Needs sponsorship for ${country(r.roleCountry)}, none offered` };
}

export type Range = { min: number; max: number | null };

export function rangesOverlap(a: Range, b: Range) {
  const aMax = a.max ?? Infinity;
  const bMax = b.max ?? Infinity;
  return a.min <= bMax && b.min <= aMax;
}

export function bandsOverlap(a: PayBand, b: PayBand) {
  if (a.currency === b.currency) return { overlap: rangesOverlap(a, b), converted: false };
  return { overlap: rangesOverlap(bandToUsd(a), bandToUsd(b)), converted: true };
}

export function compFilter(s: SeekerProfile, r: RecruiterProfile): FilterResult {
  const seekerBand = findBand(s.targetCountry, s.salaryBand);
  const recruiterBand = findBand(r.roleCountry, r.compBand);
  if (!seekerBand || !recruiterBand) return { filter: "comp", pass: false, reason: "Unknown pay band" };
  const { overlap, converted } = bandsOverlap(seekerBand, recruiterBand);
  const suffix = converted ? " after converting to USD" : "";
  return {
    filter: "comp",
    pass: overlap,
    reason: overlap ? `Pay ranges overlap${suffix}` : `Pay ranges do not overlap${suffix}`,
  };
}

const FILTERS: Record<FilterName, (s: SeekerProfile, r: RecruiterProfile) => FilterResult> = {
  roleFamily: roleFamilyFilter,
  location: locationFilter,
  sponsorship: sponsorshipFilter,
  comp: compFilter,
};

export function runFilters(s: SeekerProfile, r: RecruiterProfile): FilterResult[] {
  return FILTER_ORDER.map((name) => FILTERS[name](s, r));
}
