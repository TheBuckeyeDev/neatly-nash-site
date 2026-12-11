import { sql } from "./db";

export const MAX_HITS = 20;
const GLOBAL_HITS = 180;

export function callerKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const raw = forwarded || request.headers.get("x-real-ip")?.trim() || "local";
  return raw.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64) || "local";
}

export function rateFull(recent: number): boolean {
  return recent >= MAX_HITS;
}

/** Shared bucket for share, pay links, and AI read. */
export async function endpointLimited(caller: string, bucket: string): Promise<boolean> {
  const who = caller.slice(0, 64) || "local";
  await sql(`delete from share_attempts where at < now() - interval '1 day'`);
  const mine = await sql<{ n: number }>(
    `select count(*)::int as n from share_attempts where bucket = $1 and at > now() - interval '15 minutes'`,
    [`${bucket}:ip:${who}`],
  );
  const all = await sql<{ n: number }>(
    `select count(*)::int as n from share_attempts where bucket = 'all' and at > now() - interval '1 minute'`,
  );
  const blocked = rateFull(Number(mine[0]?.n ?? 0)) || Number(all[0]?.n ?? 0) >= GLOBAL_HITS;
  if (!blocked) {
    await sql(`insert into share_attempts (bucket) values ($1), ($2)`, [`${bucket}:ip:${who}`, `${bucket}:all`]);
  }
  return blocked;
}