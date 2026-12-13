import type { RoleRecruiterProfile, SeekerProfile, WildcardRecruiterProfile } from "../src";

export function seeker(overrides: Partial<SeekerProfile> = {}): SeekerProfile {
  return {
    role: "seeker",
    roleFamily: "engineering",
    skills: ["typescript", "react", "node"],
    experienceBand: "5_8",
    basedIn: "in",
    targetCountry: "in",
    openToRemote: "yes",
    authorizedCountries: ["in"],
    salaryBand: "in_2000000_3500000",
    talkAbout: "Moving into platform work",
    firstName: "Priya",
    links: { github: "https://github.com/priya-dev", linkedin: "https://www.linkedin.com/in/priya-s" },
    ...overrides,
  };
}

export function recruiter(overrides: Partial<RoleRecruiterProfile> = {}): RoleRecruiterProfile {
  return {
    role: "recruiter",
    hiringMode: "role",
    roleFamily: "engineering",
    mustHaveSkills: ["typescript", "react"],
    experienceBand: "5_8",
    roleCountry: "in",
    locationPolicy: "hybrid",
    sponsorship: "no",
    compBand: "in_2000000_3500000",
    companyName: "Northwind Labs Pvt Ltd",
    roleTitle: "Senior Platform Engineer",
    pitch: "Series B fintech hiring a platform team",
    links: { linkedin: "https://www.linkedin.com/in/recruiter-r", jobPosting: "https://jobs.example.com/platform-123" },
    ...overrides,
  };
}

export function wildcardRecruiter(overrides: Partial<WildcardRecruiterProfile> = {}): WildcardRecruiterProfile {
  return {
    role: "recruiter",
    hiringMode: "wildcard",
    openFamilies: ["engineering", "data"],
    wildcardSkills: ["typescript", "sql", "machine_learning"],
    experienceBand: "5_8",
    roleCountry: "in",
    locationPolicy: "hybrid",
    sponsorship: "no",
    compBand: "in_2000000_3500000",
    companyName: "Bluefin Systems",
    pitch: "Curious generalists who ship with data",
    links: { linkedin: "https://www.linkedin.com/in/wild-card" },
    ...overrides,
  };
}
