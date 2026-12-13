import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { resolveDemoBots } from "./demo/flag";

const serverRoot = import.meta.dirname ? resolve(import.meta.dirname, "..") : process.cwd();
const envFile = resolve(serverRoot, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Add it to server/.env`);
  return value;
}

function withVerifiedTls(url: string) {
  const parsed = new URL(url);
  const mode = parsed.searchParams.get("sslmode");
  if (!mode || mode === "require" || mode === "prefer" || mode === "verify-ca") parsed.searchParams.set("sslmode", "verify-full");
  return parsed.toString();
}

const production = process.env.NODE_ENV === "production";

function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (production) throw new Error("SESSION_SECRET must be set to at least 32 characters in production");
  return "development-only-session-secret-change-me";
}

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? process.env.WEB_ORIGIN ?? "http://localhost:3000,http://127.0.0.1:3000")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

export const env = {
  databaseUrl: withVerifiedTls(required("DATABASE_URL")),
  port: Number(process.env.PORT ?? 4000),
  allowedOrigins,
  webOrigin: allowedOrigins[0],
  sessionSecret: sessionSecret(),
  sparkUnlockMs: process.env.SPARK_UNLOCK_MS ? Number(process.env.SPARK_UNLOCK_MS) : undefined,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || undefined,
  botTimeScale: process.env.BOT_TIME_SCALE ? Number(process.env.BOT_TIME_SCALE) : 1,
  botShareProbability: process.env.BOT_SHARE_PROBABILITY ? Number(process.env.BOT_SHARE_PROBABILITY) : undefined,
  demoWaitMs: process.env.DEMO_WAIT_MS ? Number(process.env.DEMO_WAIT_MS) : undefined,
  demoBots: resolveDemoBots(process.env.DEMO_BOTS, process.env.NODE_ENV),
};

export function directDatabaseUrl(url: string) {
  const parsed = new URL(url);
  parsed.hostname = parsed.hostname.replace("-pooler.", ".");
  return parsed.toString();
}
