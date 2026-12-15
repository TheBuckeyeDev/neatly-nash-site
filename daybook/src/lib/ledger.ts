// Cash in, cash out, and what is still owed. Paid jobs and received deposits are money in.
// Owed is what clients still pay after deposits.

import { isBooked, isFinished } from "./jobstate";
import { depositInCents, owedCents as stillOwedCents } from "./money";

export type ExpenseCategory = "supplies" | "mileage" | "fee" | "other";

export type Expense = {
  id: string;
  date: string;
  memo: string;
  cents: number;
  category: ExpenseCategory;
};

export type LedgerJob = {
  id: string;
  clientName: string;
  status: string;
  totalCents: number;
  paidOn?: string | null;
  depositOn?: string | null;
};

export type LedgerLine = {
  id: string;
  date: string;
  name: string;
  memo: string;
  cents: number;
  direction: "in" | "out";
};

const CATEGORIES = new Set<ExpenseCategory>(["supplies", "mileage", "fee", "other"]);

export function ledger(jobs: readonly LedgerJob[], expenses: readonly Expense[]) {
  const lines: LedgerLine[] = [];
  for (const job of jobs) {
    if (job.paidOn && job.totalCents > 0) {
      lines.push({
        id: job.id,
        date: job.paidOn,
        name: job.clientName,
        memo: "Paid",
        cents: job.totalCents,
        direction: "in",
      });
      continue;
    }
    const deposit = depositInCents(job);
    if (deposit > 0 && job.depositOn) {
      lines.push({
        id: `${job.id}-deposit`,
        date: job.depositOn,
        name: job.clientName,
        memo: "Deposit",
        cents: deposit,
        direction: "in",
      });
    }
  }
  for (const expense of expenses) {
    if (expense.cents <= 0) continue;
    lines.push({
      id: expense.id,
      date: expense.date,
      name: expense.memo,
      memo: expense.category,
      cents: expense.cents,
      direction: "out",
    });
  }
  lines.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  const receivedCents = lines.filter((line) => line.direction === "in").reduce((sum, line) => sum + line.cents, 0);
  const spentCents = lines.filter((line) => line.direction === "out").reduce((sum, line) => sum + line.cents, 0);
  const owedCents = jobs
    .filter((job) => !job.paidOn && job.totalCents > 0 && (isBooked(job) || isFinished(job)))
    .reduce((sum, job) => sum + stillOwedCents(job), 0);
  return { receivedCents, spentCents, leftCents: receivedCents - spentCents, owedCents, lines };
}

export function cleanExpenses(value: unknown): Expense[] {
  if (!Array.isArray(value)) return [];
  const expenses: Expense[] = [];
  for (const item of value) {
    const cleaned = cleanExpense(item);
    if (!("error" in cleaned)) expenses.push(cleaned);
  }
  return expenses.slice(-80);
}

/** Income, expenses, and mileage for tax time. */
export function taxCsv(jobs: readonly LedgerJob[], expenses: readonly Expense[]): string {
  const rows = ["Kind,Date,Name,Amount"];
  for (const job of jobs) {
    if (!job.paidOn || job.totalCents <= 0) continue;
    rows.push(["Income", job.paidOn, cell(job.clientName), money(job.totalCents)].join(","));
  }
  for (const expense of expenses) {
    rows.push([expense.category === "mileage" ? "Mileage" : "Expense", expense.date, cell(expense.memo), money(expense.cents)].join(","));
  }
  return rows.join("\r\n") + "\r\n";
}

function money(cents: number): string {
  return (cents / 100).toFixed(2);
}

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function cleanExpense(value: unknown): Expense | { error: string } {
  if (!value || typeof value !== "object") return { error: "Add what you spent." };
  const body = value as Record<string, unknown>;
  const memo = typeof body.memo === "string" ? body.memo.trim().slice(0, 80) : "";
  if (memo === "") return { error: "Name the expense." };
  const cents = Number(body.cents);
  if (!Number.isInteger(cents) || cents < 1 || cents > 1_000_000_00) return { error: "Enter the amount." };
  const category = typeof body.category === "string" && CATEGORIES.has(body.category as ExpenseCategory) ? (body.category as ExpenseCategory) : "other";
  const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : "";
  if (date === "") return { error: "The expense needs a date." };
  const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : crypto.randomUUID();
  return { id, date, memo, cents, category };
}
