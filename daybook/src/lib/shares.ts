import { sql } from "./db";
import { mergeShelfJson, normalizeShareCode, stripSharedShelf, validShareCode } from "./share";

export const MAX_SHELF = 1_500_000;
export const MAX_BOOKS = 200;
export const MAX_TOTAL = 20_000_000;
export const MAX_HITS = 20;
const GLOBAL_HITS = 180;

export function shareTooBig(bytes: number): boolean {
  return bytes > MAX_SHELF;
}

/** A new book is refused once the table is full. An update of an existing code still fits inside the same cap. */
export function shareQuota(others: number, otherBytes: number, nextBytes: number, isNew: boolean): string | null {
  if (shareTooBig(nextBytes)) return "That book is too big to share.";
  if (isNew && others >= MAX_BOOKS) return "Sharing is full right now. Keep a copy on this phone instead.";
  if (otherBytes + nextBytes > MAX_TOTAL) return "Sharing is full right now. Keep a copy on this phone instead.";
  return null;
}

export function shareRateFull(recent: number): boolean {
  return recent >= MAX_HITS;
}

export async function shareLimited(caller: string): Promise<boolean> {
  const who = caller.slice(0, 64) || "local";
  await sql(`delete from share_attempts where at < now() - interval '1 day'`);
  const mine = await sql<{ n: number }>(
    `select count(*)::int as n from share_attempts where bucket = $1 and at > now() - interval '15 minutes'`,
    [`ip:${who}`],
  );
  const all = await sql<{ n: number }>(
    `select count(*)::int as n from share_attempts where bucket = 'all' and at > now() - interval '1 minute'`,
  );
  const blocked = shareRateFull(Number(mine[0]?.n ?? 0)) || Number(all[0]?.n ?? 0) >= GLOBAL_HITS;
  if (!blocked) {
    await sql(`insert into share_attempts (bucket) values ($1), ($2)`, [`ip:${who}`, "all"]);
  }
  return blocked;
}

export async function readShared(code: string): Promise<string | null> {
  const key = normalizeShareCode(code);
  if (!validShareCode(key)) return null;
  const rows = await sql<{ shelf: string }>("select shelf from shared_books where code = $1", [key]);
  const shelf = rows[0]?.shelf;
  return shelf ? stripSharedShelf(shelf) : null;
}

export async function writeShared(code: string, shelf: string): Promise<{ shelf: string } | { error: string }> {
  const key = normalizeShareCode(code);
  if (!validShareCode(key)) return { error: "That code doesn't look right." };
  const clean = stripSharedShelf(shelf);
  if (shareTooBig(clean.length)) return { error: "That book is too big to share." };
  let parsed: unknown;
  try {
    parsed = JSON.parse(clean) as unknown;
  } catch {
    return { error: "That book didn't read." };
  }
  if (!parsed || typeof parsed !== "object") return { error: "That book didn't read." };
  const current = await readShared(key);
  const totals = await sql<{ n: number; bytes: string | number }>(
    `select count(*)::int as n, coalesce(sum(octet_length(shelf)), 0)::bigint as bytes from shared_books where code <> $1`,
    [key],
  );
  const quota = shareQuota(Number(totals[0]?.n ?? 0), Number(totals[0]?.bytes ?? 0), clean.length, current == null);
  if (quota) return { error: quota };
  const merged = current ? mergeShelfJson(current, clean) : clean;
  const stored = stripSharedShelf(merged);
  if (shareTooBig(stored.length)) return { error: "That book is too big to share." };
  await sql(
    `insert into shared_books (code, shelf) values ($1, $2)
     on conflict (code) do update set shelf = excluded.shelf, updated_at = now()`,
    [key, stored],
  );
  return { shelf: stored };
}
