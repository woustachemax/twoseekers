"use client";

import Link from "next/link";
import {
  COUNTRIES,
  EXPERIENCE_BANDS,
  LINK_FIELDS,
  LOCATION_POLICIES,
  OPEN_TO_REMOTE_OPTIONS,
  ROLE_FAMILIES,
  SPONSORSHIP_OPTIONS,
  findBand,
  OPEN_ACROSS_ROLES,
  familyLabel,
  labelOf,
  recruiterSkills,
  skillLabel,
  type LinkFieldId,
  type Profile,
} from "@two-seekers/shared";
import { Reveal } from "@/components/reveal";
import { Spinner } from "@/components/spinner";
import { btn } from "@/components/ui";
import { useClearOutdatedProfile, useStoredProfile } from "@/lib/profile-storage";

export function ProfileCard() {
  const profile = useStoredProfile();
  useClearOutdatedProfile(profile);

  if (profile === undefined || profile === "invalid") {
    return (
      <div className="flex h-96 items-center justify-center text-muted">
        <Spinner size={20} label="Loading your profile" />
      </div>
    );
  }

  if (profile === null) {
    return (
      <div className="flex flex-col items-center gap-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">No profile yet</h1>
        <p className="text-muted">Answer a few quick questions to get started.</p>
        <Link href="/screen" className={`${btn.primary} px-8 py-3`}>
          Start screening
        </Link>
      </div>
    );
  }

  const seeker = profile.role === "seeker";
  const wildcard = profile.role === "recruiter" && profile.hiringMode === "wildcard";
  const skills = seeker ? profile.skills : recruiterSkills(profile);
  const heading =
    profile.role === "recruiter" && profile.hiringMode === "wildcard"
      ? familyLabel(OPEN_ACROSS_ROLES)
      : labelOf(ROLE_FAMILIES, profile.roleFamily);
  const band = seeker ? findBand(profile.targetCountry, profile.salaryBand) : findBand(profile.roleCountry, profile.compBand);
  const links = Object.entries(profile.links).filter(([, v]) => v) as [LinkFieldId, string][];

  return (
    <article className="flex flex-col gap-6 rounded-card border border-line bg-surface p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-wide text-subtle">{seeker ? "Job seeker" : "Recruiter"}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{heading}</h1>
        </div>
        <Link
          href="/screen?edit=1"
          className={btn.secondary}
        >
          Edit
        </Link>
      </div>

      <blockquote className="border-l-2 border-line pl-4 text-lg text-fg">
        “{seeker ? profile.talkAbout : profile.pitch}”
      </blockquote>

      <div className="flex flex-col gap-2">
        <p className="text-sm text-subtle">{seeker ? "Skills" : wildcard ? "Skills that catch your eye" : "Must-have skills"}</p>
        <div className="flex flex-wrap gap-2">
          {skills.map((id) => (
            <span key={id} className="rounded-badge bg-raised px-3 py-1 text-sm text-fg">
              {skillLabel(id)}
            </span>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        {rows(profile).map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-subtle">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
        <div>
          <dt className="text-sm text-subtle">{seeker ? "Target base salary" : "Base comp band"}</dt>
          <dd>
            <Reveal>
              <span className="block font-medium">{band?.label}</span>
              {band?.sublabel && <span className="block text-xs text-subtle">{band.sublabel}</span>}
            </Reveal>
          </dd>
        </div>
      </dl>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        {privateRows(profile).map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-subtle">{label}</dt>
            <dd>
              {value ? (
                <Reveal>
                  <span className="block break-words font-medium">{value}</span>
                </Reveal>
              ) : (
                <span className="text-sm text-subtle">Not added</span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2">
        <p className="text-sm text-subtle">Links</p>
        {links.length === 0 ? (
          <p className="text-sm text-subtle">None added</p>
        ) : (
          <Reveal label={links.length === 1 ? "Show 1 link" : `Show ${links.length} links`}>
            <ul className="flex flex-col gap-1 text-left">
              {links.map(([k, v]) => (
                <li key={k} className="break-all text-sm">
                  <span className="text-subtle">{LINK_FIELDS[k].label}: </span>
                  <a href={v} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4">
                    {v}
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>

    </article>
  );
}

function privateRows(profile: Profile): [string, string | undefined][] {
  if (profile.role === "seeker") return [["First name", profile.firstName]];
  return [
    ["Company", profile.companyName],
    ["Role title", profile.roleTitle],
  ];
}

function rows(profile: Profile): [string, string][] {
  if (profile.role === "seeker") {
    return [
      ["Experience", labelOf(EXPERIENCE_BANDS, profile.experienceBand)],
      ["Based in", labelOf(COUNTRIES, profile.basedIn)],
      ["Wants to work in", labelOf(COUNTRIES, profile.targetCountry)],
      ["Remote", labelOf(OPEN_TO_REMOTE_OPTIONS, profile.openToRemote)],
      [
        "No sponsorship needed in",
        profile.authorizedCountries.length ? profile.authorizedCountries.map((c) => labelOf(COUNTRIES, c)).join(", ") : "None",
      ],
    ];
  }
  return [
    ...(profile.hiringMode === "wildcard"
      ? ([["Open to", profile.openFamilies.map(familyLabel).join(", ")]] as [string, string][])
      : []),
    ["Hiring for", labelOf(EXPERIENCE_BANDS, profile.experienceBand)],
    ["Role based in", labelOf(COUNTRIES, profile.roleCountry)],
    ["Location policy", labelOf(LOCATION_POLICIES, profile.locationPolicy)],
    ["Sponsorship", labelOf(SPONSORSHIP_OPTIONS, profile.sponsorship)],
  ];
}
