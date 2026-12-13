import type { CountryId } from "./countries";
import type { LinkFieldId } from "./links";
import { OPEN_ACROSS_ROLES, type ExperienceBandId, type RoleFamilyId } from "./options";
import type { SkillId } from "./skills";
import { recruiterSkills, type Profile } from "./profile";

export type Stage = 0 | 1 | 2;

export type MatchContext = { score: number; sharedSkills: SkillId[] };

export type StageZeroView = {
  stage: 0;
  role: Profile["role"];
  roleFamily: RoleFamilyId | typeof OPEN_ACROSS_ROLES;
  sharedSkills: SkillId[];
  score: number;
  oneLine: string;
};

export type StageOneView = Omit<StageZeroView, "stage"> & {
  stage: 1;
  experienceBand: ExperienceBandId;
  skills: SkillId[];
  country: CountryId;
  companyName?: string;
  roleTitle?: string;
  firstName?: string;
  openFamilies?: string[];
};

export type StageTwoView = Omit<StageOneView, "stage"> & {
  stage: 2;
  links: Partial<Record<LinkFieldId, string>>;
};

export type VisibleProfile = StageZeroView | StageOneView | StageTwoView;

export function visibleProfile(subject: Profile, match: MatchContext, stage: 0): StageZeroView;
export function visibleProfile(subject: Profile, match: MatchContext, stage: 1): StageOneView;
export function visibleProfile(subject: Profile, match: MatchContext, stage: 2): StageTwoView;
export function visibleProfile(subject: Profile, match: MatchContext, stage: Stage): VisibleProfile;
export function visibleProfile(subject: Profile, match: MatchContext, stage: Stage): VisibleProfile {
  const roleFamily: StageZeroView["roleFamily"] =
    subject.role === "recruiter" && subject.hiringMode === "wildcard" ? OPEN_ACROSS_ROLES : subject.roleFamily;
  const base = {
    role: subject.role,
    roleFamily,
    sharedSkills: [...match.sharedSkills],
    score: match.score,
    oneLine: subject.role === "seeker" ? subject.talkAbout : subject.pitch,
  };
  if (stage === 0) return { stage: 0, ...base };

  const stageOne = {
    ...base,
    experienceBand: subject.experienceBand,
    ...(subject.role === "seeker"
      ? {
          skills: [...subject.skills],
          country: subject.basedIn,
          ...(subject.firstName ? { firstName: subject.firstName } : {}),
        }
      : {
          skills: [...recruiterSkills(subject)],
          country: subject.roleCountry,
          companyName: subject.companyName,
          ...(subject.roleTitle ? { roleTitle: subject.roleTitle } : {}),
          ...(subject.hiringMode === "wildcard" ? { openFamilies: [...subject.openFamilies] } : {}),
        }),
  };
  if (stage === 1) return { stage: 1, ...stageOne };

  const links: Partial<Record<LinkFieldId, string>> = {};
  for (const [key, value] of Object.entries(subject.links)) {
    if (typeof value === "string" && value) links[key as LinkFieldId] = value;
  }
  return { stage: 2, ...stageOne, links };
}
