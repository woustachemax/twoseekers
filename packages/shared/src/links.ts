import { z } from "zod";
import type { RoleFamilyId } from "./options";

export type LinkFieldId =
  | "linkedin"
  | "website"
  | "github"
  | "kaggle"
  | "dribbble"
  | "behance"
  | "portfolio"
  | "writingSamples"
  | "companyWebsite"
  | "jobPosting";

type LinkField = {
  id: LinkFieldId;
  label: string;
  placeholder: string;
  hosts: string[] | null;
  path: RegExp | null;
  canonicalHost?: string;
  keepPath: boolean;
};

const HANDLE = /^\/([A-Za-z0-9_-]{2,40})\/?$/;

export const LINK_FIELDS: Record<LinkFieldId, LinkField> = {
  linkedin: {
    id: "linkedin",
    label: "LinkedIn",
    placeholder: "linkedin.com/in/your-name",
    hosts: ["linkedin.com"],
    path: /^\/in\/([A-Za-z0-9_%-]{3,100})\/?$/,
    canonicalHost: "www.linkedin.com",
    keepPath: false,
  },
  website: {
    id: "website",
    label: "Personal website",
    placeholder: "yourname.dev",
    hosts: null,
    path: null,
    keepPath: true,
  },
  github: {
    id: "github",
    label: "GitHub",
    placeholder: "github.com/username",
    hosts: ["github.com"],
    path: /^\/([A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38})\/?$/,
    canonicalHost: "github.com",
    keepPath: false,
  },
  kaggle: {
    id: "kaggle",
    label: "Kaggle",
    placeholder: "kaggle.com/username",
    hosts: ["kaggle.com"],
    path: HANDLE,
    canonicalHost: "www.kaggle.com",
    keepPath: false,
  },
  dribbble: {
    id: "dribbble",
    label: "Dribbble",
    placeholder: "dribbble.com/username",
    hosts: ["dribbble.com"],
    path: HANDLE,
    canonicalHost: "dribbble.com",
    keepPath: false,
  },
  behance: {
    id: "behance",
    label: "Behance",
    placeholder: "behance.net/username",
    hosts: ["behance.net"],
    path: HANDLE,
    canonicalHost: "www.behance.net",
    keepPath: false,
  },
  portfolio: {
    id: "portfolio",
    label: "Portfolio",
    placeholder: "yourname.com/work",
    hosts: null,
    path: null,
    keepPath: true,
  },
  writingSamples: {
    id: "writingSamples",
    label: "Writing samples",
    placeholder: "medium.com/@you or yourname.substack.com",
    hosts: null,
    path: null,
    keepPath: true,
  },
  companyWebsite: {
    id: "companyWebsite",
    label: "Company website",
    placeholder: "company.com",
    hosts: null,
    path: null,
    keepPath: true,
  },
  jobPosting: {
    id: "jobPosting",
    label: "Job posting",
    placeholder: "company.com/careers/role",
    hosts: null,
    path: null,
    keepPath: true,
  },
};

export const ROLE_FAMILY_LINKS: Record<RoleFamilyId, LinkFieldId[]> = {
  engineering: ["github"],
  data: ["github", "kaggle"],
  design: ["portfolio", "dribbble", "behance"],
  product: ["portfolio"],
  marketing: ["portfolio"],
  sales: ["portfolio"],
  finance: [],
  operations: [],
  people: [],
  content: ["portfolio", "writingSamples"],
  customer_success: [],
  other: ["portfolio"],
};

export const SEEKER_BASE_LINKS: LinkFieldId[] = ["linkedin", "website"];
export const RECRUITER_LINKS: LinkFieldId[] = ["linkedin", "companyWebsite", "jobPosting"];

export function linkFieldsFor(role: "seeker" | "recruiter", roleFamily: RoleFamilyId | undefined): LinkFieldId[] {
  if (role === "recruiter") return RECRUITER_LINKS;
  return [...SEEKER_BASE_LINKS, ...(roleFamily ? ROLE_FAMILY_LINKS[roleFamily] : [])];
}

const HOSTNAME = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export type LinkResult = { ok: true; value: string } | { ok: false; error: string };

export function normalizeLink(fieldId: LinkFieldId, input: string): LinkResult {
  const field = LINK_FIELDS[fieldId];
  const raw = input.trim();
  if (!raw) return { ok: false, error: "Empty" };
  if (/\s/.test(raw)) return { ok: false, error: "Links cannot contain spaces" };

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { ok: false, error: "That does not look like a link" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, error: "Use an http or https link" };
  if (url.username || url.password) return { ok: false, error: "That does not look like a link" };

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!HOSTNAME.test(host)) return { ok: false, error: "That does not look like a link" };

  if (field.hosts) {
    const allowed = field.hosts.some((h) => host === h || host.endsWith(`.${h}`));
    if (!allowed) return { ok: false, error: `Use a ${field.hosts.join(" or ")} link` };
    const match = field.path?.exec(url.pathname);
    if (!match) return { ok: false, error: `Use the format ${field.placeholder}` };
    return { ok: true, value: `https://${field.canonicalHost}${url.pathname.replace(/\/$/, "")}` };
  }

  const path = field.keepPath ? url.pathname.replace(/\/$/, "") : "";
  const search = field.keepPath ? url.search : "";
  return { ok: true, value: `https://${host}${path}${search}` };
}

export function linkSchema(fieldId: LinkFieldId) {
  return z.string().transform((s, ctx) => {
    const result = normalizeLink(fieldId, s);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.error });
      return z.NEVER;
    }
    return result.value;
  });
}

export const SeekerLinksSchema = z
  .object({
    linkedin: linkSchema("linkedin").optional(),
    website: linkSchema("website").optional(),
    github: linkSchema("github").optional(),
    kaggle: linkSchema("kaggle").optional(),
    dribbble: linkSchema("dribbble").optional(),
    behance: linkSchema("behance").optional(),
    portfolio: linkSchema("portfolio").optional(),
    writingSamples: linkSchema("writingSamples").optional(),
  })
  .strict();

export const RecruiterLinksSchema = z
  .object({
    linkedin: linkSchema("linkedin").optional(),
    companyWebsite: linkSchema("companyWebsite").optional(),
    jobPosting: linkSchema("jobPosting").optional(),
  })
  .strict();

export type SeekerLinks = z.infer<typeof SeekerLinksSchema>;
export type RecruiterLinks = z.infer<typeof RecruiterLinksSchema>;
