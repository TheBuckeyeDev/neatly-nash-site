// One way to say a job's price, what's still owed, and how long it takes. Every screen reads from here.

import { depositCents } from "./estimate";
import { formatDays, formatMoney } from "./pricing";
import { isProductName } from "./product";

export type MoneyJob = {
  clientName: string;
  status: string;
  totalCents: number;
  laborCents?: number;
  materialsCents?: number;
  travelCents?: number;
  paidOn?: string | null;
  depositOn?: string | null;
};

const WAITING = new Set(["walkthrough", "quoted"]);
const BOOKED = new Set(["booked", "in_progress"]);

/** The work itself. Supplies and travel ride beside it, never folded in. */
type Priced = Pick<MoneyJob, "totalCents" | "laborCents" | "materialsCents" | "travelCents">;

export function workCents(job: Priced): number {
  if (typeof job.laborCents === "number") return job.laborCents;
  return Math.max(0, job.totalCents - (job.materialsCents ?? 0) - (job.travelCents ?? 0));
}

/** "$1,050 + about $90 supplies + $40 travel". The first figure is the one she quoted. */
export function priceLine(job: Priced): string {
  return [formatMoney(workCents(job)), ...extras(job)].join(" + ");
}

/** The part after the work figure, for screens that set the figure large: "+ about $90 supplies". */
export function extrasLine(job: Pick<MoneyJob, "materialsCents" | "travelCents">): string {
  const parts = extras(job);
  return parts.length > 0 ? `+ ${parts.join(" + ")}` : "";
}

function extras(job: Pick<MoneyJob, "materialsCents" | "travelCents">): string[] {
  return [
    ...((job.materialsCents ?? 0) > 0 ? [`about ${formatMoney(job.materialsCents ?? 0)} supplies`] : []),
    ...((job.travelCents ?? 0) > 0 ? [`${formatMoney(job.travelCents ?? 0)} travel`] : []),
  ];
}

type Owing = Pick<MoneyJob, "totalCents" | "paidOn" | "depositOn">;

export function depositInCents(job: Owing): number {
  return job.depositOn ? depositCents(job.totalCents) : 0;
}

/** What the client still pays. The deposit comes off the moment it's in. */
export function owedCents(job: Owing): number {
  if (job.paidOn) return 0;
  return Math.max(0, job.totalCents - depositInCents(job));
}

/** "Jordan owes $525, deposit $525 in." */
export function owedLine(job: MoneyJob): string {
  const first = job.clientName.trim().split(/\s+/)[0] || "They";
  const deposit = depositInCents(job);
  const owes = `${first} owes ${formatMoney(owedCents(job))}`;
  return deposit > 0 && !job.paidOn ? `${owes}, deposit ${formatMoney(deposit)} in.` : `${owes}.`;
}

export type Totals = {
  /** Booked visits not yet paid, at what's still owed. */
  bookedCents: number;
  /** Quotes out, waiting on a yes. */
  waitingCents: number;
  /** Finished visits not yet paid, at what's still owed. */
  dueCents: number;
  line: string;
};

/** "$1,800 booked · $3,750 waiting · $600 due". Home, Clients, Bookings, and Team all print this. */
export function bookTotals(jobs: readonly MoneyJob[]): Totals {
  let bookedCents = 0;
  let waitingCents = 0;
  let dueCents = 0;
  for (const job of jobs) {
    if (job.paidOn) continue;
    if (BOOKED.has(job.status)) bookedCents += owedCents(job);
    else if (WAITING.has(job.status)) waitingCents += job.totalCents;
    else if (job.status === "done") dueCents += owedCents(job);
  }
  const parts = [
    ...(bookedCents > 0 ? [`${formatMoney(bookedCents)} booked`] : []),
    ...(waitingCents > 0 ? [`${formatMoney(waitingCents)} waiting`] : []),
    ...(dueCents > 0 ? [`${formatMoney(dueCents)} due`] : []),
  ];
  return { bookedCents, waitingCents, dueCents, line: parts.length > 0 ? parts.join(" · ") : "Nothing open yet" };
}

/** In her units: "about 14 hours, 1¾ of your days". */
export function timeLine(days: number, hoursPerDay: number): string {
  const hours = Math.round(days * hoursPerDay * 2) / 2;
  const said = Number.isInteger(hours) ? String(hours) : `${Math.floor(hours) || ""}½`;
  const quarters = Math.round(days * 4);
  const number = formatDays(days).replace(/ days?$/, "");
  const ofYour = quarters === 4 ? "one of your days" : quarters < 4 ? `${number} of your day` : `${number} of your days`;
  return `about ${said} ${hours === 1 ? "hour" : "hours"}, ${ofYour}`;
}

/** Initials of her business, or SL until she names it. The app's own name is not her initials. */
export function invoicePrefix(business: string): string {
  const words = business
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0 || isProductName(words.join(" "))) return "SL";
  const initials = words.length === 1 ? words[0].slice(0, 2) : words.slice(0, 3).map((word) => word[0]).join("");
  return initials.toUpperCase();
}
