import { sql } from "./db";
import { addTransition, cleanTransitions, stateOf } from "./jobstate";

export function jobIdFromPayRef(ref: string): string | null {
  const id = ref.split(":")[0]?.trim() ?? "";
  return id.length > 0 && id.length <= 80 ? id : null;
}

export async function recordDepositPaid(owner: string, jobId: string): Promise<void> {
  await sql(
    `insert into job_deposit_paid (owner, job_id) values ($1, $2)
     on conflict (owner, job_id) do update set paid_at = excluded.paid_at`,
    [owner.slice(0, 120), jobId.slice(0, 80)],
  );
}

export async function listDepositPaid(owner: string): Promise<{ jobId: string; paidAt: string }[]> {
  const rows = await sql<{ job_id: string; paid_at: string | Date }>(
    "select job_id, paid_at from job_deposit_paid where owner = $1 order by paid_at",
    [owner.slice(0, 120)],
  );
  return rows.map((row) => ({
    jobId: row.job_id,
    paidAt: typeof row.paid_at === "string" ? row.paid_at : row.paid_at.toISOString(),
  }));
}

export async function clearDepositPaid(owner: string, jobIds: readonly string[]): Promise<void> {
  if (jobIds.length === 0) return;
  await sql(`delete from job_deposit_paid where owner = $1 and job_id = any($2::text[])`, [owner.slice(0, 120), jobIds]);
}

/** Marks deposit_paid on matching jobs in a local shelf JSON string. */
export function applyDepositsToShelf(shelfRaw: string, deposits: readonly { jobId: string; paidAt: string }[]): string {
  if (deposits.length === 0) return shelfRaw;
  let parsed: { jobs?: unknown };
  try {
    parsed = JSON.parse(shelfRaw) as { jobs?: unknown };
  } catch {
    return shelfRaw;
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.jobs)) return shelfRaw;
  const day = (iso: string) => iso.slice(0, 10);
  const map = new Map(deposits.map((row) => [row.jobId, day(row.paidAt)]));
  const jobs = parsed.jobs.map((item) => {
    if (!item || typeof item !== "object") return item;
    const row = item as { id?: string; depositOn?: string | null; status?: string; transitions?: unknown[] };
    const id = row.id ?? "";
    const paidDay = map.get(id);
    if (!paidDay || row.depositOn || typeof row.status !== "string") return item;
    const state = stateOf({ status: row.status, depositOn: row.depositOn });
    if (!["lead", "estimate_drafted", "estimate_sent", "accepted"].includes(state)) return item;
    const at = new Date().toISOString();
    const transitions = addTransition(cleanTransitions(row.transitions), "deposit_paid", at);
    return { ...row, status: "deposit_paid", depositOn: paidDay, transitions };
  });
  return JSON.stringify({ ...parsed, jobs });
}