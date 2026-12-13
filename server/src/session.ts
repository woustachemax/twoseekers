import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { db } from "./db/client";
import { sessions } from "./db/schema";
import { bearer, issueToken, readToken, tokenFromProtocols } from "./token";

const LEGACY_COOKIE = "ts_sid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findSession(id: string | undefined | null) {
  if (!id || !UUID.test(id)) return null;
  const [row] = await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, id)).returning({ id: sessions.id });
  return row?.id ?? null;
}

export async function ensureSession(c: Context) {
  const claim = readToken(bearer(c.req.header("authorization")));
  if (claim) {
    const id = await findSession(claim.sessionId);
    if (id) return { sessionId: id, token: claim.refresh ? issueToken(id) : bearer(c.req.header("authorization"))! };
  }
  const legacy = await findSession(getCookie(c, LEGACY_COOKIE));
  if (legacy) {
    deleteCookie(c, LEGACY_COOKIE, { path: "/" });
    return { sessionId: legacy, token: issueToken(legacy) };
  }
  const [row] = await db.insert(sessions).values({}).returning({ id: sessions.id });
  return { sessionId: row.id, token: issueToken(row.id) };
}

export async function sessionFromRequest(c: Context) {
  const claim = readToken(bearer(c.req.header("authorization")));
  return claim ? findSession(claim.sessionId) : null;
}

export async function sessionFromHandshake(c: Context) {
  const claim = readToken(tokenFromProtocols(c.req.header("sec-websocket-protocol")));
  return claim ? findSession(claim.sessionId) : null;
}
