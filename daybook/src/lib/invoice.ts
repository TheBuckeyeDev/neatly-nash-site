// One invoice for a visit. The number stays with the job and is never handed out twice.

import { isBooked, isFinished } from "./jobstate";
import { formatMoney, SPACES } from "./pricing";
import { spokenDate } from "./connections";
import { clientBusinessName } from "./handoff";
import { depositInCents, invoicePrefix, owedCents } from "./money";

export const FIRST_INVOICE = 1001;

export type InvoiceJob = {
  id: string;
  clientName: string;
  town: string;
  serviceName: string;
  status?: string;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  scheduledOn: string | null;
  paidOn?: string | null;
  depositOn?: string | null;
  invoiceNo?: number | null;
  visit?: { spaceIds: string[] };
};

export type InvoiceDocument = {
  number: string;
  business: string;
  billTo: string;
  town: string;
  room: string;
  lines: { label: string; amount: string }[];
  total: string;
  due: string;
  paid: boolean;
  paidOn: string;
  text: string;
};

/** "NN-1004": her initials and the number the book gave this job. */
export function invoiceNumber(invoiceNo: number | null | undefined, business: string): string {
  return `${invoicePrefix(clientBusinessName(business))}-${invoiceNo ?? "new"}`;
}

/** Jobs that appear on the Invoices screen: finished work, or booked work still unpaid. */
export function invoiceListJobs<T extends { status: string; scheduledOn: string | null; paidOn?: string | null }>(jobs: readonly T[]): T[] {
  return jobs.filter((job) => isFinished(job) || (isBooked(job) && !job.paidOn));
}

/** One line for Business and Invoices: same jobs, same counts. */
export function invoicesSummaryLine<T extends { status: string; scheduledOn: string | null; paidOn?: string | null; invoiceNo?: number | null }>(
  jobs: readonly T[],
): string {
  const list = invoiceListJobs(jobs);
  const open = list.filter((job) => !job.paidOn).length;
  const paid = list.filter((job) => job.paidOn).length;
  if (list.length === 0) return "None yet";
  const parts = [
    ...(open > 0 ? [`${open} open`] : []),
    ...(paid > 0 ? [`${paid} paid`] : []),
  ];
  return parts.join(", ") || "None yet";
}

/**
 * Gives every invoice-list job its own number, counting up from the last one handed out.
 * Deleting a job never frees its number, because the counter only moves forward.
 */
export function numberInvoices<T extends { id: string; status: string; scheduledOn: string | null; paidOn?: string | null; invoiceNo?: number | null }>(
  jobs: readonly T[],
  seq: number,
): { jobs: T[]; seq: number; changed: boolean } {
  const taken = jobs.reduce((top, job) => Math.max(top, job.invoiceNo ?? 0), 0);
  let next = Math.max(seq, taken + 1, FIRST_INVOICE);
  let changed = next !== seq;
  const waiting = invoiceListJobs(jobs)
    .filter((job) => !job.invoiceNo)
    .slice()
    .sort((a, b) => (a.scheduledOn ?? "9999").localeCompare(b.scheduledOn ?? "9999") || a.id.localeCompare(b.id));
  const given = new Map<string, number>();
  for (const job of waiting) {
    given.set(job.id, next);
    next += 1;
    changed = true;
  }
  return {
    jobs: jobs.map((job) => (given.has(job.id) ? { ...job, invoiceNo: given.get(job.id) } : job)),
    seq: next,
    changed,
  };
}

/** Gives one finished job its invoice number when she sends the invoice. A done job stays unnumbered until then. */
export function issueInvoiceNumber<T extends { id: string; invoiceNo?: number | null }>(
  jobs: readonly T[],
  seq: number,
  jobId: string,
): { jobs: T[]; seq: number } {
  const job = jobs.find((item) => item.id === jobId);
  if (!job || job.invoiceNo) return { jobs: jobs.slice(), seq };
  const taken = jobs.reduce((top, item) => Math.max(top, item.invoiceNo ?? 0), 0);
  const next = Math.max(seq, taken + 1, FIRST_INVOICE);
  return {
    jobs: jobs.map((item) => (item.id === jobId ? { ...item, invoiceNo: next } : item)),
    seq: next + 1,
  };
}

export function invoiceDocument(job: InvoiceJob, business: string): InvoiceDocument {
  const roomId = job.visit?.spaceIds[0];
  const room = SPACES.find((space) => space.id === roomId)?.name ?? job.serviceName;
  const lines = [{ label: job.serviceName || room, amount: formatMoney(job.laborCents) }];
  if (job.materialsCents > 0) lines.push({ label: "Supplies", amount: formatMoney(job.materialsCents) });
  if (job.travelCents > 0) lines.push({ label: "Travel", amount: formatMoney(job.travelCents) });
  const deposit = depositInCents(job);
  if (deposit > 0) lines.push({ label: "Deposit in", amount: `−${formatMoney(deposit)}` });
  const due = job.scheduledOn ? spokenDate(job.scheduledOn) : "when the visit is done";
  const total = formatMoney(job.paidOn ? job.totalCents : owedCents(job));
  const number = invoiceNumber(job.invoiceNo, business);
  const first = job.clientName.trim().split(/\s+/)[0] || "there";
  return {
    number,
    business: clientBusinessName(business),
    billTo: job.clientName,
    town: job.town,
    room,
    lines,
    total,
    due,
    paid: Boolean(job.paidOn),
    paidOn: job.paidOn ? spokenDate(job.paidOn) : "",
    text: `Hi ${first}, invoice ${number} for the ${room.toLowerCase()} is ${total}, due ${due}.`,
  };
}
