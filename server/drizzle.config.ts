import { defineConfig } from "drizzle-kit";
import { directDatabaseUrl, env } from "./src/env";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: directDatabaseUrl(env.databaseUrl) },
  strict: true,
});
