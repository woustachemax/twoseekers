import WebSocket from "ws";
import type { ClientEvent, Profile, ServerEvent } from "@two-seekers/shared";

export const serverUrl = () => process.env.SERVER_URL ?? "http://localhost:4000";
export const WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:3000";

export async function newSession() {
  const res = await fetch(`${serverUrl()}/session`, { method: "POST", headers: { Origin: WEB_ORIGIN } });
  if (!res.ok) throw new Error(`POST /session failed with ${res.status}`);
  const { token } = (await res.json()) as { token: string };
  return token;
}

export type TestClient = Awaited<ReturnType<typeof openClient>>;

export async function openClient(name: string, cookie?: string, origin = WEB_ORIGIN) {
  const session = cookie ?? (await newSession());
  const ws = new WebSocket(`${serverUrl().replace(/^http/, "ws")}/ws`, ["two-seekers", session], { headers: { Origin: origin } });
  const inbox: ServerEvent[] = [];
  const all: ServerEvent[] = [];
  const waiters: { pred: (e: ServerEvent) => boolean; resolve: (e: ServerEvent) => void }[] = [];
  ws.on("message", (data) => {
    const event = JSON.parse(String(data)) as ServerEvent;
    all.push(event);
    const waiter = waiters.find((w) => w.pred(event));
    if (waiter) {
      waiters.splice(waiters.indexOf(waiter), 1);
      waiter.resolve(event);
    } else inbox.push(event);
  });
  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("unexpected-response", (_req, res) => reject(new Error(`${name}: HTTP ${res.statusCode}`)));
    ws.once("error", reject);
  });

  function next<T extends ServerEvent["type"]>(type: T, pred: (e: Extract<ServerEvent, { type: T }>) => boolean = () => true, ms = 8000) {
    const match = (e: ServerEvent) => e.type === type && pred(e as Extract<ServerEvent, { type: T }>);
    const found = inbox.find(match);
    if (found) {
      inbox.splice(inbox.indexOf(found), 1);
      return Promise.resolve(found as Extract<ServerEvent, { type: T }>);
    }
    return new Promise<Extract<ServerEvent, { type: T }>>((resolve, reject) => {
      const waiter = { pred: match, resolve: (e: ServerEvent) => resolve(e as Extract<ServerEvent, { type: T }>) };
      waiters.push(waiter);
      setTimeout(() => {
        const i = waiters.indexOf(waiter);
        if (i >= 0) {
          waiters.splice(i, 1);
          reject(new Error(`${name} timed out waiting for ${type}`));
        }
      }, ms);
    });
  }

  return {
    name,
    session,
    all,
    send: (event: ClientEvent) => ws.send(JSON.stringify(event)),
    next,
    drain: () => inbox.splice(0, inbox.length),
    close: () => ws.close(),
  };
}

let failures = 0;
export function check(label: string, ok: boolean, detail?: unknown) {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail === undefined ? "" : `  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
}
export function finish() {
  console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function uniqueSeeker(overrides: Partial<Extract<Profile, { role: "seeker" }>> = {}): Profile {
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
  } as Profile;
}

export function uniqueRecruiter(overrides: Partial<Extract<Profile, { role: "recruiter" }>> = {}): Profile {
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
    companyName: "Northwind Labs",
    roleTitle: "Senior Platform Engineer",
    pitch: "Series B fintech hiring a platform team",
    links: { linkedin: "https://www.linkedin.com/in/rec-r", jobPosting: "https://jobs.example.com/platform-123" },
    ...overrides,
  } as Profile;
}

export async function matchedPair(seekerProfile = uniqueSeeker(), recruiterProfile = uniqueRecruiter()) {
  const seeker = await openClient("seeker");
  const recruiter = await openClient("recruiter");
  seeker.send({ type: "join", profile: seekerProfile });
  recruiter.send({ type: "join", profile: recruiterProfile });
  const [sm, rm] = await Promise.all([seeker.next("matched"), recruiter.next("matched")]);
  return { seeker, recruiter, sm, rm };
}

export const PRIVATE_MARKERS = [
  "Northwind", "Senior Platform", "Priya", "github.com", "linkedin.com", "jobs.example.com",
  "salaryBand", "compBand", "in_2000000_3500000", "companyName", "roleTitle", "firstName", "links",
];

export function leaks(payload: unknown, markers = PRIVATE_MARKERS) {
  const json = JSON.stringify(payload);
  return markers.filter((m) => json.includes(m));
}

export async function api<T>(cookie: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${serverUrl()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${cookie}`, Origin: WEB_ORIGIN, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as T };
}

export async function startTestServer(port: number, env: Record<string, string>) {
  const { spawn } = await import("node:child_process");
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, PORT: String(port), ...env },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (d) => (stderr += String(d)));
  const url = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${url}/health`)).ok) return { url, stop: () => child.kill("SIGTERM") };
    } catch {}
    await sleep(250);
  }
  child.kill("SIGTERM");
  throw new Error(`Test server did not start: ${stderr.slice(-500)}`);
}
