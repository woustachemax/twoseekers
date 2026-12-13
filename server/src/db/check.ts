import { sql } from "drizzle-orm";
import { db, pool } from "./client";
import { sessions } from "./schema";

const columns = await db.execute(sql`
  select column_name, data_type, is_nullable, column_default
  from information_schema.columns
  where table_schema = 'public' and table_name = 'sessions'
  order by ordinal_position
`);
const migrations = await db.execute(sql`select id, created_at from drizzle.__drizzle_migrations order by id`);
const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(sessions);

console.log("sessions columns:");
console.table(columns.rows);
console.log("applied migrations:", migrations.rows.length);
console.log("sessions rows:", count);
await pool.end();
