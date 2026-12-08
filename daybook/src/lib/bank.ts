// Deposits from her bank, matched to jobs on the phone. The server keeps only money that
// came in: no spending, no balances, no merchant names, no account numbers.

import { depositCents } from "./estimate";

export type BankDeposit = {
  id: string;
  date: string;
  cents: number;
  source: DepositSource;
};

export type DepositSource = "Stripe payout" | "Square payout" | "Venmo" | "Cash App" | "Chime" | "Zelle" | "Deposit";

export type PlaidTransaction = {
  transaction_id?: unknown;
  amount?: unknown;
  date?: unknown;
  pending?: unknown;
  name?: unknown;
  merchant_name?: unknown;
  iso_currency_code?: unknown;
};

export type MatchJob = {
  id: string;
  clientName: string;
  status: string;
  totalCents: number;
  depositOn?: string | null;
  paidOn?: string | null;
};

export type DepositMatch = {
  deposit: BankDeposit;
  jobId: string;
  clientName: string;
  kind: "deposit" | "paid";
};

const WINDOW_DAYS = 45;
const SOURCES: Array<[RegExp, DepositSource]> = [
  [/stripe/i, "Stripe payout"],
  [/\bsquare\b|\bsq \*|gosq/i, "Square payout"],
  [/venmo/i, "Venmo"],
  [/cash ?app|square cash/i, "Cash App"],
  [/chime/i, "Chime"],
  [/zelle/i, "Zelle"],
];

export function depositSource(text: string): DepositSource {
  return SOURCES.find(([pattern]) => pattern.test(text))?.[1] ?? "Deposit";
}

/** Plaid reports money in as a negative amount. Everything else is dropped here, on the server. */
export function bankDeposits(transactions: readonly PlaidTransaction[], today: string): BankDeposit[] {
  const since = shiftDays(today, -WINDOW_DAYS);
  const seen = new Set<string>();
  const deposits: BankDeposit[] = [];
  for (const item of transactions) {
    if (typeof item.transaction_id !== "string" || typeof item.amount !== "number" || typeof item.date !== "string") continue;
    if (item.pending === true || item.amount >= 0) continue;
    if (item.iso_currency_code !== undefined && item.iso_currency_code !== null && item.iso_currency_code !== "USD") continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || item.date < since || item.date > today) continue;
    if (seen.has(item.transaction_id)) continue;
    seen.add(item.transaction_id);
    const text = `${typeof item.name === "string" ? item.name : ""} ${typeof item.merchant_name === "string" ? item.merchant_name : ""}`;
    deposits.push({ id: item.transaction_id, date: item.date, cents: Math.round(-item.amount * 100), source: depositSource(text) });
  }
  return deposits.sort((a, b) => b.date.localeCompare(a.date));
}

/** One deposit matches one job when exactly one open amount equals it. Payouts that bundle jobs stay unmatched. */
export function matchDeposits(jobs: readonly MatchJob[], deposits: readonly BankDeposit[]): DepositMatch[] {
  const expected: Array<{ cents: number; job: MatchJob; kind: DepositMatch["kind"] }> = [];
  for (const job of jobs) {
    if (job.paidOn) continue;
    const half = depositCents(job.totalCents);
    if ((job.status === "walkthrough" || job.status === "quoted") && !job.depositOn) expected.push({ cents: half, job, kind: "deposit" });
    if (job.status === "booked" || job.status === "in_progress" || job.status === "done") {
      expected.push({ cents: job.totalCents, job, kind: "paid" });
      if (job.depositOn && half > 0 && half < job.totalCents) expected.push({ cents: job.totalCents - half, job, kind: "paid" });
    }
  }
  const used = new Set<string>();
  const matches: DepositMatch[] = [];
  for (const deposit of deposits) {
    const fits = expected.filter((item) => item.cents === deposit.cents && !used.has(item.job.id));
    const jobs = new Set(fits.map((item) => item.job.id));
    if (jobs.size !== 1) continue;
    const fit = fits[0];
    used.add(fit.job.id);
    matches.push({ deposit, jobId: fit.job.id, clientName: fit.job.clientName, kind: fit.kind });
  }
  return matches;
}

export function cleanDeposits(value: unknown): BankDeposit[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): BankDeposit[] => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    if (typeof row.id !== "string" || typeof row.date !== "string" || typeof row.cents !== "number") return [];
    const source = SOURCES.some(([, name]) => name === row.source) ? (row.source as DepositSource) : "Deposit";
    return [{ id: row.id.slice(0, 80), date: row.date.slice(0, 10), cents: Math.round(row.cents), source }];
  });
}

function shiftDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
