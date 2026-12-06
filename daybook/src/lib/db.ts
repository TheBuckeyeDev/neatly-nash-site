import { mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;

// Next compiles each route on its own, so a module-level database would be a
// different empty database per route. One shared local file keeps the book intact.
const globalForDb = globalThis as unknown as { daybookLocal?: Promise<PGlite> };
const localDir = join(dirname(fileURLToPath(import.meta.url)), "../../.data/pglite");

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  globalForDb.daybookLocal ??= startLocal().catch((error: unknown) => {
    globalForDb.daybookLocal = undefined;
    throw error;
  });
  return (await (await globalForDb.daybookLocal).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  await mkdir(localDir, { recursive: true });
  const db = new PGlite(localDir);
  await db.exec(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const files = (await readdir(join(localDir, "../../migrations")).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const done = new Set((await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
  for (const file of files) {
    if (done.has(file)) continue;
    await db.exec(await readFile(join(localDir, "../../migrations", file), "utf8"));
    await db.query("insert into schema_migrations (name) values ($1)", [file]);
  }
  return db;
}
