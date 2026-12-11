// One way to say a job's price, what's still owed, and how long it takes. Every screen reads from here.

import { isFinished, isVisit, stateOf } from "./jobstate";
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
  scheduledOn?: string | null;
  assigneeId?: string | null;
};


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

/**
 * Until the deposit is marked paid, what they owe is the deposit (the deposit percent of the quote).
 * After that, it is the balance.
 */
export function owedNowCents(job: Owing): number {
  if (job.paidOn) return 0;
  if (!job.depositOn) return depositCents(job.totalCents);
  return owedCents(job);
}

/** "Jordan owes $525." The price line stays on its own line. */
export function owedLine(job: MoneyJob): string {
  const first = job.clientName.trim().split(/\s+/)[0] || "They";
  if (job.paidOn) return `${first} is paid.`;
  return `${first} owes ${formatMoney(owedNowCents(job))}.`;
}

/** A visit whose status is Booked (or on the visit) and that has a date. */
export function countsAsBooked(job: { status: string; scheduledOn?: string | null; paidOn?: string | null }): boolean {
  return !job.paidOn && isVisit(job);
}

/** A quote that is drafted, out, or "they said yes" with no date. */
export function countsAsWaiting(job: { status: string; scheduledOn?: string | null; paidOn?: string | null }): boolean {
  if (job.paidOn) return false;
  const state = stateOf(job);
  if (state === "estimate_drafted" || state === "estimate_sent") return true;
  return state === "accepted" && !job.scheduledOn;
}

export type PersonOpen = { id: string; open: number; cents: number };

export type Totals = {
  /** Dated booked visits, at the quoted price. */
  bookedCents: number;
  bookedCount: number;
  /** Quotes out, drafted, or yes with no date, at the quoted price. */
  waitingCents: number;
  waitingCount: number;
  /** Finished visits not yet paid, at what's still owed. */
  dueCents: number;
  bookedLabel: string;
  waitingLabel: string;
  /** Open work per person, same jobs and same quoted price as booked and waiting. */
  people: PersonOpen[];
  line: string;
};

function countLabel(kind: "Booked" | "Waiting", count: number): string {
  if (kind === "Booked") return `Booked: ${count} ${count === 1 ? "visit" : "visits"} with a date.`;
  return `Waiting: ${count} ${count === 1 ? "quote" : "quotes"} with no date.`;
}

/**
 * The one total for Home, Business, Today, the calendar, and The Crew.
 * Booked and waiting are the quoted price. Open per person is those same jobs.
 */
export function bookTotals(
  jobs: readonly MoneyJob[],
  people: readonly { id: string }[] = [],
  assign: (job: MoneyJob) => string = (job) => job.assigneeId ?? people[0]?.id ?? "",
): Totals {
  const booked = jobs.filter((job) => countsAsBooked(job));
  const waiting = jobs.filter((job) => countsAsWaiting(job));
  const bookedCents = booked.reduce((sum, job) => sum + workCents(job), 0);
  const waitingCents = waiting.reduce((sum, job) => sum + workCents(job), 0);
  let dueCents = 0;
  for (const job of jobs) {
    if (!job.paidOn && isFinished(job)) dueCents += owedCents(job);
  }
  const known = new Set(people.map((person) => person.id));
  const ownerId = people[0]?.id ?? "";
  const openJobs = [...booked, ...waiting];
  const byPerson = people.map((person) => {
    const mine = openJobs.filter((job) => {
      const id = assign(job);
      const who = id && known.has(id) ? id : ownerId;
      return who === person.id;
    });
    return { id: person.id, open: mine.length, cents: mine.reduce((sum, job) => sum + workCents(job), 0) };
  });
  const parts = [
    ...(booked.length > 0 ? [`${formatMoney(bookedCents)} booked`] : []),
    ...(waiting.length > 0 ? [`${formatMoney(waitingCents)} waiting`] : []),
    ...(dueCents > 0 ? [`${formatMoney(dueCents)} due`] : []),
  ];
  return {
    bookedCents,
    bookedCount: booked.length,
    waitingCents,
    waitingCount: waiting.length,
    dueCents,
    bookedLabel: countLabel("Booked", booked.length),
    waitingLabel: countLabel("Waiting", waiting.length),
    people: byPerson,
    line: parts.length > 0 ? parts.join(" · ") : "Nothing open yet",
  };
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
