import { mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

/** Cursor publish sets CURSOR_APP_ID; Netlify sets NETLIFY; Vercel sets VERCEL. */
function publishedHost(): boolean {
  const env = process.env;
  return (
    (env.CURSOR_APP_ID?.trim() ?? "") !== "" ||
    (env.NETLIFY?.trim() ?? "") !== "" ||
    (env.VERCEL?.trim() ?? "") !== "" ||
    (env.AWS_LAMBDA_FUNCTION_NAME?.trim() ?? "") !== ""
  );
}

function building(): boolean {
  return process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
}

// Next compiles each route on its own, so a module-level database would be a
// different empty database per route. One shared local file keeps the book intact.
const globalForDb = globalThis as unknown as { daybookLocal?: Promise<PGlite>; daybookPool?: pg.Pool };
const localDir = join(dirname(fileURLToPath(import.meta.url)), "../../.data/pglite");

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    globalForDb.daybookPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await globalForDb.daybookPool.query(text, params)).rows as T[];
  }
  // Deployed hosts (Netlify included) must use Postgres. PGlite needs a writable
  // disk and would otherwise crash the function with an empty 500 body.
  if (publishedHost() && !building()) {
    throw new Error("DATABASE_URL is not set on this host.");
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
