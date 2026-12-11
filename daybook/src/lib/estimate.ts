// What the client sees after the walkthrough: her name, their rooms, one number, and how to hold the day.
// Every dollar comes from the saved quote or from priceQuote. Sentences name only what is on the quote.

import { isVisit, stateOf } from "./jobstate";
import { rangePrice, spaceRanges, type DraftRange } from "./capture";
import { workCents } from "./money";
import { MATERIALS, SPACES, formatMoney, priceQuote, type QuoteLine, type ServiceId, type Settings, type SpaceId } from "./pricing";

/** The first brand kit. Client pages use it, never the app chrome. */
export const NEATLY_NASH_KIT = {
  ink: "#63421F",
  accent: "#C68A50",
  ground: "#FBF7EE",
  soft: "#F2C9A0",
  sage: "#A9C0B4",
  hairline: "#E3CFB6",
  display: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
  body: 'Jost, "Helvetica Neue", Arial, sans-serif',
} as const;

export const GOOD_FOR_DAYS = 14;
export const TERMS = `Half holds the day. Good for ${GOOD_FOR_DAYS} days.`;

export function bookingTerms(settings: Pick<Settings, "depositPercent" | "cancelWindowHours" | "cancelKeepsDeposit">): string {
  const percent = settings.depositPercent ?? 50;
  const hours = settings.cancelWindowHours ?? 48;
  const window =
    settings.cancelKeepsDeposit === false
      ? `Cancel at least ${hours} hours before the visit to move the day.`
      : `Cancel at least ${hours} hours before the visit to move the day. Inside that window, the deposit stays.`;
  return `${percent}% holds the day. Good for ${GOOD_FOR_DAYS} days. ${window}`;
}

/** Two days without a reply, then one nudge. There is never a second. */
export const NUDGE_AFTER_DAYS = 2;

export type EstimateJob = {
  id: string;
  clientName: string;
  clientId?: string;
  serviceName: string;
  status: string;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  lines: QuoteLine[];
  town: string;
  scheduledOn: string | null;
  visit?: { service: ServiceId; spaceIds: SpaceId[]; rooms: number; condition: string };
  depositOn?: string | null;
  paidOn?: string | null;
  sentAt?: string | null;
  nudgedAt?: string | null;
  intakeRange?: DraftRange | null;
};

export type EstimateSpace = { number: string; title: string; sentence: string };

export type ClientEstimate = {
  business: string;
  clientName: string;
  madeFor: string;
  spaces: EstimateSpace[];
  promise: string;
  totalCents: number;
  total: string;
  breakdown: string[];
  addOn: { spaceId: SpaceId; cents: number; line: string } | null;
  terms: string;
  goodThrough: string;
  depositCents: number;
  deposit: string;
  payUrl: string | null;
  openDays: string[];
  /** Low to high per space. The total she says is still the one most likely number. */
  ranges: string[];
};

const CONTAINERS = new Set<string>(["bin-small", "bin-medium", "bin-large", "basket", "dividers", "hooks", "liner"]);
const HANGING = new Set<SpaceId>(["closet", "kids-closet"]);

const WHERE: Record<SpaceId, string> = {
  pantry: "the pantry",
  closet: "the closet",
  "kids-closet": "the kids' closet",
  playroom: "the playroom",
  kitchen: "the kitchen",
  garage: "the garage",
  mudroom: "the mudroom",
  office: "the office",
  other: "the room",
  "drop-zone": "the drop zone",
  laundry: "the laundry room",
  linen: "the linen closet",
  bedroom: "the bedroom",
  lunch: "the lunch station",
};

/** The one room that pairs with each space, offered as a second line the client can say yes to. */
const ADD_ON: Record<SpaceId, SpaceId> = {
  pantry: "lunch",
  kitchen: "pantry",
  closet: "linen",
  "kids-closet": "playroom",
  playroom: "kids-closet",
  garage: "mudroom",
  mudroom: "drop-zone",
  "drop-zone": "mudroom",
  office: "drop-zone",
  other: "lunch",
  laundry: "linen",
  linen: "laundry",
  bedroom: "closet",
  lunch: "pantry",
};

/** The deposit from her settings, default half. */
export function depositCents(totalCents: number, depositPercent = 50): number {
  const pct = Math.min(100, Math.max(0, Math.round(depositPercent)));
  return Math.max(0, Math.floor((totalCents * pct) / 100));
}

/** The tasks the saved quote actually carries, read from its lines. */
export function tasksOnJob(job: Pick<EstimateJob, "lines" | "visit">): {
  contain: boolean;
  label: boolean;
  donate: boolean;
  hang: boolean;
} {
  const names = new Set(job.lines.map((line) => line.label));
  const containerNames = MATERIALS.filter((item) => CONTAINERS.has(item.id)).map((item) => item.name);
  const labelName = MATERIALS.find((item) => item.id === "labels")?.name ?? "Labels";
  return {
    contain: containerNames.some((name) => names.has(name)),
    label: names.has(labelName),
    donate: names.has("Edit") || names.has("Donate"),
    hang: (job.visit?.spaceIds ?? []).some((id) => HANGING.has(id)),
  };
}

/** One first-person sentence per space, in her voice. */
export function spaceSentences(job: Pick<EstimateJob, "lines" | "visit" | "serviceName">): EstimateSpace[] {
  const tasks = tasksOnJob(job);
  const visit = job.visit;
  const number = (index: number) => String(index + 1).padStart(2, "0");
  const finish = (clauses: string[]) => `I'll ${listOf(clauses)}.`;
  const extras = (bins: string) => [
    ...(tasks.contain ? [bins] : []),
    ...(tasks.label ? [tasks.contain ? "label every bin" : "label where things go"] : []),
  ];
  if (!visit) return [{ number: number(0), title: job.serviceName, sentence: finish(["sort the space", ...extras("give each group its own bin")]) }];

  if (visit.service === "whole-home") {
    return [
      {
        number: number(0),
        title: `Your home, ${visit.rooms} rooms`,
        sentence: finish([`work room by room through ${visit.rooms} rooms`, ...extras("give each room the bins it needs")]),
      },
    ];
  }
  if (visit.service === "move-in") {
    return [
      {
        number: number(0),
        title: `Moving in, ${visit.rooms} rooms`,
        sentence: finish([`unpack ${visit.rooms} rooms`, "set each one up so it works from the first day", ...(tasks.label ? ["label where things go"] : [])]),
      },
    ];
  }
  if (visit.service === "dorm") {
    return [{ number: number(0), title: "The dorm", sentence: finish(["set up the closet, desk, and storage on move-in day", ...extras("fit bins to the space")]) }];
  }
  const ids = [...new Set(visit.spaceIds)];
  if (visit.service === "tune-up") {
    const id = ids[0];
    return [
      {
        number: number(0),
        title: id ? `${titleOf(id)} tune-up` : "Tune-up",
        sentence: finish([`reset ${id ? WHERE[id] : "the space"}`, "tighten the system you already have", ...(tasks.label ? ["refresh the labels"] : [])]),
      },
    ];
  }
  return ids.map((id, index) => ({
    number: number(index),
    title: titleOf(id),
    sentence: finish([
      `sort everything in ${WHERE[id]}`,
      ...(tasks.hang && HANGING.has(id) ? ["hang what stays"] : []),
      ...extras("give each group its own bin"),
    ]),
  }));
}

/** One add-on the client can say yes to, priced by priceQuote as the difference it makes to this visit. */
export function addOnFor(job: Pick<EstimateJob, "visit" | "lines">, settings: Settings): ClientEstimate["addOn"] {
  const visit = job.visit;
  if (!visit || (visit.service !== "reset" && visit.service !== "weekday-fix")) return null;
  const first = visit.spaceIds[0];
  if (!first) return null;
  const extra = ADD_ON[first];
  if (visit.spaceIds.includes(extra)) return null;
  const base = {
    service: visit.service,
    rooms: visit.rooms,
    condition: visit.condition as Parameters<typeof priceQuote>[0]["condition"],
    materials: [],
    ownedCreditCents: 0,
    town: "",
    ...(tasksOnJob(job).donate ? { donate: true } : {}),
  };
  const without = priceQuote({ ...base, spaceIds: visit.spaceIds }, settings);
  const withIt = priceQuote({ ...base, spaceIds: [...visit.spaceIds, extra] }, settings);
  if (!without.ok || !withIt.ok) return null;
  const cents = withIt.quote.laborCents - without.quote.laborCents;
  if (cents <= 0) return null;
  return { spaceId: extra, cents, line: `Add ${WHERE[extra]} for ${formatMoney(cents)}.` };
}

/** The next days with nothing booked, skipping Sundays. */
export function openDays(jobs: readonly Pick<EstimateJob, "status" | "scheduledOn">[], today: string, count = 2): string[] {
  const taken = new Set(jobs.filter((job) => isVisit(job)).map((job) => job.scheduledOn));
  const start = parseDay(today);
  if (!start) return [];
  const days: string[] = [];
  for (let step = 1; step <= 60 && days.length < count; step += 1) {
    const day = new Date(start.getTime() + step * 86400000);
    if (day.getUTCDay() === 0) continue;
    const iso = day.toISOString().slice(0, 10);
    if (!taken.has(iso)) days.push(iso);
  }
  return days;
}

export function weekdayDate(iso: string): string {
  const day = parseDay(iso);
  if (!day) return iso;
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(day);
}

export function goodThrough(from: string): string {
  const day = parseDay(from.slice(0, 10));
  if (!day) return "";
  const end = new Date(day.getTime() + GOOD_FOR_DAYS * 86400000);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(end);
}

export function clientEstimate(args: {
  job: EstimateJob;
  settings: Settings;
  jobs: readonly Pick<EstimateJob, "status" | "scheduledOn">[];
  today: string;
  payUrl: string | null;
  offerAddOn?: boolean;
}): ClientEstimate {
  const { job, settings } = args;
  const tasks = tasksOnJob(job);
  const deposit = depositCents(job.totalCents, args.settings.depositPercent);
  const materials = job.lines.find((line) => line.label === "Materials")?.detail ?? "";
  const breakdown = [
    ...(job.intakeRange ? [`From their photos, about ${rangePrice(job.intakeRange)}. Firm after I see it.`] : []),
    ...(job.materialsCents > 0 ? [`+ about ${formatMoney(job.materialsCents)} supplies${materials ? `, ${materials}` : ""}`] : []),
    ...(job.travelCents > 0 ? [`+ ${formatMoney(job.travelCents)} travel`] : []),
  ];
  const promise = [
    ...(tasks.donate
      ? [settings.donationsSameDay ? "I haul what you don't keep, the same day." : "What you don't keep is bagged for you to drop off. I don't haul it."]
      : []),
    ...(settings.comebackIncluded ? ["If it doesn't hold, I come back."] : []),
  ].join(" ");
  return {
    business: settings.businessName.trim(),
    clientName: job.clientName,
    madeFor: `Made for ${job.clientName}`,
    spaces: spaceSentences(job),
    promise,
    totalCents: job.totalCents,
    total: formatMoney(job.laborCents),
    breakdown,
    addOn: args.offerAddOn === false ? null : addOnFor(job, settings),
    terms: bookingTerms(args.settings),
    goodThrough: goodThrough(job.sentAt ?? args.today),
    depositCents: deposit,
    deposit: formatMoney(deposit),
    payUrl: args.payUrl,
    openDays: openDays(args.jobs, args.today).map(weekdayDate),
    ranges: job.visit ? spaceRanges(job.visit, settings) : [],
  };
}

/** The text that rides with the picture, and the body of smsQuote and mailtoQuote. */
export function estimateLines(estimate: ClientEstimate): string[] {
  const first = estimate.clientName.trim().split(/\s+/)[0] || "there";
  return [
    `Hi ${first}, here's your estimate from ${estimate.business}.`,
    ...estimate.spaces.map((space) => `${space.title}: ${space.sentence}`),
    ...estimate.ranges,
    `The price is ${estimate.total}${estimate.breakdown.length > 0 ? `, ${estimate.breakdown.map((part) => part.replace(/^\+ /, "plus ")).join(", ")}` : ""}.`,
    ...(estimate.addOn ? [estimate.addOn.line] : []),
    ...(estimate.openDays.length > 0 ? [`I have ${listOf(estimate.openDays, "or")} open.`] : []),
  ];
}

/** Sent, no yes and no deposit, no reply since it went out, two days on, and never nudged before. */
export function needsNudge(
  job: Pick<EstimateJob, "status" | "sentAt" | "nudgedAt" | "depositOn" | "clientId">,
  heard: readonly { clientId: string; who: string; at: string }[],
  today: string,
): boolean {
  if (stateOf(job) !== "estimate_sent" || !job.sentAt || job.nudgedAt || job.depositOn) return false;
  const sent = parseDay(job.sentAt.slice(0, 10));
  const now = parseDay(today);
  if (!sent || !now) return false;
  if ((now.getTime() - sent.getTime()) / 86400000 < NUDGE_AFTER_DAYS) return false;
  const sentAt = job.sentAt;
  return !heard.some((message) => message.who === "them" && message.clientId === job.clientId && message.at > sentAt);
}

export function withNudges<T extends Pick<EstimateJob, "status" | "sentAt" | "nudgedAt" | "depositOn" | "clientId">>(
  jobs: readonly T[],
  heard: readonly { clientId: string; who: string; at: string }[],
  today: string,
): (T & { nudge: boolean })[] {
  return jobs.map((job) => ({ ...job, nudge: needsNudge(job, heard, today) }));
}

/** Short and warm, in her voice, with the room and the price. */
export function nudgeText(job: Pick<EstimateJob, "clientName" | "visit" | "serviceName" | "totalCents" | "laborCents" | "materialsCents" | "travelCents">): string {
  const first = job.clientName.trim().split(/\s+/)[0] || "there";
  const id = job.visit?.spaceIds[0];
  const what = id && job.visit?.service !== "whole-home" && job.visit?.service !== "move-in" ? WHERE[id].replace(/^the /, "") : job.serviceName.toLowerCase();
  const price = formatMoney(workCents(job));
  return `Hi ${first}, just checking in on the ${what} estimate (${price}). If one of those days works, half holds it. No rush.`;
}

function titleOf(id: SpaceId): string {
  if (id === "kitchen") return "Kitchen";
  return SPACES.find((space) => space.id === id)?.name ?? id;
}

function parseDay(iso: string): Date | null {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

/** Whole days since the estimate went out. */
export function daysSinceSent(sentAt: string | null | undefined, today: string): number | null {
  if (!sentAt) return null;
  const sent = parseDay(sentAt.slice(0, 10));
  const now = parseDay(today);
  if (!sent || !now) return null;
  return Math.floor((now.getTime() - sent.getTime()) / 86400000);
}

/** Quotes still out after three days, at the quoted work total. */
export function staleWaitingCents(
  jobs: readonly {
    status: string;
    sentAt?: string | null;
    totalCents: number;
    laborCents?: number;
    materialsCents?: number;
    travelCents?: number;
    paidOn?: string | null;
  }[],
  today: string,
): number {
  let cents = 0;
  for (const job of jobs) {
    if (job.paidOn || stateOf(job) !== "estimate_sent") continue;
    const days = daysSinceSent(job.sentAt, today);
    if (days === null || days < 3) continue;
    cents += workCents(job);
  }
  return cents;
}

function listOf(items: string[], joiner = "and"): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} ${joiner} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, ${joiner} ${items[items.length - 1]}`;
}
