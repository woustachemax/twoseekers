import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

const VERSION = "v1";
export const TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const REFRESH_BEFORE_MS = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(payload: string) {
  return createHmac("sha256", env.sessionSecret).update(payload).digest("base64url");
}

export function issueToken(sessionId: string, now = Date.now()) {
  const payload = `${VERSION}.${sessionId}.${now + TOKEN_TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

export function readToken(token: string | undefined | null, now = Date.now()) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION || !UUID.test(parts[1])) return null;
  const expires = Number(parts[2]);
  if (!Number.isFinite(expires) || expires <= now) return null;
  const expected = Buffer.from(sign(parts.slice(0, 3).join(".")));
  const given = Buffer.from(parts[3]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { sessionId: parts[1], expires, refresh: expires - now < REFRESH_BEFORE_MS };
}

export function bearer(header: string | undefined) {
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

export const WS_PROTOCOL = "two-seekers";

export function tokenFromProtocols(header: string | undefined) {
  const list = (header ?? "").split(",").map((p) => p.trim());
  if (list[0] !== WS_PROTOCOL) return null;
  return list[1] ?? null;
}
