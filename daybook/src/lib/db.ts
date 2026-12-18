import { mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { BookUnavailableError } from "./book-error";

const MIGRATION_LOCK = 7272741;

/**
 * Tables the sign-in path needs before it can tell a wrong password from a
 * missing database. Build-time migrate no-ops when DATABASE_URL is hidden
 * from the Netlify build, so the first request creates these itself.
 */
export const CRITICAL_SCHEMA_SQL = `
create table if not exists share_attempts (
  bucket text not null,
  at timestamptz not null default now()
);
create index if not exists share_attempts_bucket_at on share_attempts (bucket, at);
create table if not exists shared_books (
  code text primary key,
  shelf text not null,
  updated_at timestamptz not null default now()
);
create table if not exists job_deposit_paid (
  owner text not null,
  job_id text not null,
  paid_at timestamptz not null default now(),
  primary key (owner, job_id)
);
create table if not exists organizer_logins (
  username text primary key,
  password_salt text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists organizer_sessions (
  token_hash text primary key,
  username text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
`;

/** Read at call time so a Netlify build that hides DATABASE_URL cannot bake in "". */
function bookDatabaseUrl(): string {
  return process.env.DATABASE_URL?.trim() ?? "";
}

function bookDirectUrl(): string {
  return process.env.DATABASE_URL_UNPOOLED?.trim() || bookDatabaseUrl();
}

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

function pgCode(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error) || (error as { code: unknown }).code == null) return "";
  return String((error as { code: unknown }).code);
}

/** Duplicate table, column, or index: the migration is already in this database. */
function alreadyPresent(error: unknown): boolean {
  return pgCode(error) === "42P07" || pgCode(error) === "42701" || pgCode(error) === "42710";
}

// Next compiles each route on its own, so a module-level database would be a
// different empty database per route. One shared local file keeps the book intact.
const globalForDb = globalThis as unknown as {
  daybookLocal?: Promise<PGlite>;
  daybookPool?: pg.Pool;
  daybookSchema?: Promise<void>;
};
const localDir = join(dirname(fileURLToPath(import.meta.url)), "../../.data/pglite");

async function findMigrations(): Promise<string | null> {
  const here = dirname(fileURLToPath(import.meta.url));
  const seen = new Set<string>();
  for (const start of [process.cwd(), here]) {
    let dir = start;
    for (let depth = 0; depth < 8; depth += 1) {
      const candidate = join(dir, "migrations");
      if (!seen.has(candidate)) {
        seen.add(candidate);
        const names = await readdir(candidate).catch(() => [] as string[]);
        if (names.includes("008_organizer_sessions.sql")) return candidate;
      }
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

async function connectBookClient(connectionString: string): Promise<pg.Client> {
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  return client;
}

async function applyPendingMigrations(client: pg.Client): Promise<void> {
  const dir = await findMigrations();
  if (!dir) {
    console.error("book migrate: migrations folder was not in this deploy");
    return;
  }
  await client.query("set lock_timeout = '15s'");
  try {
    await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK]);
  } catch (error) {
    console.error("book migrate: lock skipped", pgCode(error), error instanceof Error ? error.message : "unknown");
  }
  try {
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();
    const done = new Set((await client.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
    for (const file of files) {
      if (done.has(file)) continue;
      const body = await readFile(join(dir, file), "utf8");
      await client.query("begin");
      try {
        await client.query(body);
        await client.query("insert into schema_migrations (name) values ($1) on conflict (name) do nothing", [file]);
        await client.query("commit");
        console.log(`book migrate: applied ${file}`);
      } catch (error) {
        await client.query("rollback");
        if (!alreadyPresent(error)) throw error;
        await client.query("insert into schema_migrations (name) values ($1) on conflict (name) do nothing", [file]);
        console.error(`book migrate: ${file} already in the database (${pgCode(error)})`);
      }
    }
  } finally {
    await client.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK]).catch(() => undefined);
  }
}

async function localDb(): Promise<PGlite> {
  globalForDb.daybookLocal ??= startLocal().catch((error: unknown) => {
    globalForDb.daybookLocal = undefined;
    throw error;
  });
  return globalForDb.daybookLocal;
}

function unavailable(error: unknown): BookUnavailableError {
  if (error instanceof BookUnavailableError) return error;
  const message = error instanceof Error ? error.message : "The book database is not available.";
  return new BookUnavailableError(message);
}

/** Create the sign-in tables, then any migration the build step skipped. */
export async function ensureBookSchema(): Promise<void> {
  if (building()) return;
  const databaseUrl = bookDatabaseUrl();
  if (databaseUrl !== "") {
    const direct = bookDirectUrl();
    let client: pg.Client;
    try {
      try {
        client = await connectBookClient(direct);
      } catch (error) {
        if (direct === databaseUrl) throw unavailable(error);
        console.error("book schema: direct URL failed, trying DATABASE_URL");
        client = await connectBookClient(databaseUrl);
      }
    } catch (error) {
      throw unavailable(error);
    }
    try {
      await client.query(CRITICAL_SCHEMA_SQL);
      try {
        await applyPendingMigrations(client);
      } catch (error) {
        // Sign-in only needs the critical tables. A later migration must not
        // keep every /api/session call returning 500 before the password check.
        console.error("book migrate: deferred", pgCode(error), error instanceof Error ? error.message : "unknown");
      }
    } catch (error) {
      throw unavailable(error);
    } finally {
      await client.end();
    }
    return;
  }
  if (publishedHost()) throw new BookUnavailableError("DATABASE_URL is not set on this host.");
  const db = await localDb();
  await db.exec(CRITICAL_SCHEMA_SQL);
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!building()) {
    globalForDb.daybookSchema ??= ensureBookSchema().catch((error: unknown) => {
      globalForDb.daybookSchema = undefined;
      throw error;
    });
    await globalForDb.daybookSchema;
  }
  const databaseUrl = bookDatabaseUrl();
  if (databaseUrl !== "") {
    globalForDb.daybookPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await globalForDb.daybookPool.query(text, params)).rows as T[];
  }
  // Deployed hosts (Netlify included) must use Postgres. PGlite needs a writable
  // disk and would otherwise crash the function with an empty 500 body.
  if (publishedHost() && !building()) {
    throw new BookUnavailableError("DATABASE_URL is not set on this host.");
  }
  return (await (await localDb()).query<T>(text, params)).rows;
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
