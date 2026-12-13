import type { StageOneView } from "../visibility";
import type { FilterName } from "./filters";
import type { RankedRecruiter } from "./rank";

export type DebugMatchesResponse = {
  seed: number;
  seekerIndex: number;
  seekers: { index: number; label: string }[];
  seeker: StageOneView;
  totalRecruiters: number;
  passedCount: number;
  eliminatedBy: Record<FilterName, number>;
  top: (RankedRecruiter & { recruiter: StageOneView })[];
};
