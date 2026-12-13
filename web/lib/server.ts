import type { Verdict } from "@two-seekers/shared";

export type { Verdict };

export const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";

export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? `${SERVER_URL.replace(/^http/, "ws")}/ws`;
export const WS_PROTOCOL = "two-seekers";

const TOKEN_KEY = "two-seekers.session";

export function sessionToken() {
  return typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);
}

function authHeaders(): Record<string, string> {
  const token = sessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export type SessionInfo = { token: string; demoBots: boolean };

let lastSession: Promise<SessionInfo> | null = null;

export async function ensureSession() {
  const request = (async () => {
    const res = await fetch(`${SERVER_URL}/session`, { method: "POST", headers: authHeaders() });
    if (!res.ok) throw new Error(`Session request failed (${res.status})`);
    const info = (await res.json()) as { token: string; demoBots?: boolean };
    window.localStorage.setItem(TOKEN_KEY, info.token);
    return { token: info.token, demoBots: info.demoBots === true };
  })();
  lastSession = request;
  request.catch(() => {
    if (lastSession === request) lastSession = null;
  });
  return request;
}

export function sessionInfo() {
  return lastSession ?? ensureSession();
}


export async function sendFeedback(chatId: string, verdict: Verdict) {
  const res = await fetch(`${SERVER_URL}/chats/${chatId}/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ verdict }),
  });
  if (!res.ok) throw new Error(`Feedback failed (${res.status})`);
  return (await res.json()) as { ok: true; blocked: boolean };
}

export async function getJson<T>(path: string): Promise<T> {
  await ensureSession();
  const res = await fetch(`${SERVER_URL}${path}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return (await res.json()) as T;
}
