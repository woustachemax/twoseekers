import type { Stage } from "./visibility";

export const MESSAGE_MAX = 500;

export const BLOCKED_NOTICE =
  "Not sent. Links, emails and company names stay hidden until you both unlock them with Spark and Share.";

export type BlockReason = "link" | "email" | "company";

export type ModerationResult = { ok: true } | { ok: false; reason: BlockReason; notice: string };

const GENERIC_TLDS = [
  "com", "net", "org", "io", "dev", "ai", "app", "xyz", "tech", "site", "online", "info", "biz", "link", "page",
  "work", "works", "store", "shop", "design", "studio", "blog", "cloud", "art", "live", "life", "world", "space",
  "team", "email", "digital", "agency", "today", "news", "club", "fun", "pro", "careers", "jobs", "career", "me",
  "website", "codes", "software", "systems", "solutions", "consulting", "media", "network", "company", "global",
  "ventures", "capital", "finance", "money", "group", "studio", "gallery", "photo", "photography", "portfolio",
  "social", "chat", "one", "top", "vip", "wiki", "zone", "build", "run", "ink", "rocks", "ninja", "guru", "expert",
].join("|");

const FILE_LIKE_ENDINGS = "md|py|sh|rs|pl|cs|js|ts|rb|db|go|pm|hs|kt|ex|ml";

const TLDS = `(?:${GENERIC_TLDS}|(?!(?:${FILE_LIKE_ENDINGS})(?![a-z]))[a-z]{2})`;

const EMAIL = new RegExp(
  String.raw`[a-z0-9._%+-]+\s*(?:@|\(\s*at\s*\)|\[\s*at\s*\]|\s+at\s+)\s*[a-z0-9-]+(?:\s*(?:\.|\(\s*dot\s*\)|\[\s*dot\s*\]|\s+dot\s+)\s*[a-z0-9-]+)*\s*(?:\.|\(\s*dot\s*\)|\[\s*dot\s*\]|\s+dot\s+)\s*(?:${TLDS})\b`,
  "i",
);

const LINK_PATTERNS = [
  /\b(?:https?|ftp):\/\//i,
  /\bwww\s*\.\s*[a-z0-9-]/i,
  new RegExp(String.raw`\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:${TLDS})(?![a-z0-9])(?:[/:?#]\S*)?`, "i"),
  new RegExp(String.raw`\b[a-z0-9-]{2,}\s*(?:\(\s*dot\s*\)|\[\s*dot\s*\]|\s+dot\s+)\s*(?:${TLDS})\b`, "i"),
];

const COMPANY_SUFFIXES = new Set([
  "inc", "incorporated", "llc", "ltd", "limited", "plc", "gmbh", "ag", "bv", "nv", "pvt", "private",
  "pte", "pty", "co", "corp", "corporation", "company", "sa", "sas", "srl", "oy", "aps", "as",
]);

function tokens(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function companyNameCore(companyName: string) {
  const parts = tokens(companyName);
  while (parts.length > 1 && COMPANY_SUFFIXES.has(parts[parts.length - 1])) parts.pop();
  return parts;
}

function joinSpacedLetters(text: string) {
  return text.replace(/(?:(?<![a-z0-9])[a-z0-9](?:[\s._-]+|$)){3,}/gi, (run) => `${run.replace(/[\s._-]+/g, "")} `);
}

export function mentionsCompany(text: string, companyName: string) {
  const core = companyNameCore(companyName);
  const joined = core.join("");
  if (joined.length < 3) return false;
  const words = tokens(joinSpacedLetters(text));
  for (let i = 0; i + core.length <= words.length; i++) {
    if (core.every((part, j) => words[i + j] === part)) return true;
  }
  return core.length > 1 && words.includes(joined);
}

export function containsEmail(text: string) {
  return EMAIL.test(text);
}

export function containsLink(text: string) {
  return LINK_PATTERNS.some((p) => p.test(text));
}

export function moderateMessage(text: string, context: { stage: Stage; companyName?: string }): ModerationResult {
  if (context.stage < 2) {
    if (containsEmail(text)) return { ok: false, reason: "email", notice: BLOCKED_NOTICE };
    if (containsLink(text)) return { ok: false, reason: "link", notice: BLOCKED_NOTICE };
  }
  if (context.stage < 1 && context.companyName && mentionsCompany(text, context.companyName)) {
    return { ok: false, reason: "company", notice: BLOCKED_NOTICE };
  }
  return { ok: true };
}
