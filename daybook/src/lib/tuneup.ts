// The tune-up she offers when a job is done.
// The price comes from priceQuote's Seasonal Tune-Up, so it follows her rates.
// What the client reads carries her business name, never the product's.

import { googleCalendarUrl } from "./connections";
import { householdNote, type SpacePlan } from "./plan";
import { clientBusinessName, icsForQuote, mailtoQuote, smsQuote, type Handoff } from "./handoff";
import {
  SPACES,
  formatDays,
  formatMoney,
  priceQuote,
  serviceName,
  type ConditionId,
  type Quote,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "./pricing";

/** About one season after the visit, on the same weekday. */
export const TUNE_UP_WEEKS = 13;

export type TuneUpJob = {
  clientName: string;
  phone: string;
  email: string;
  town: string;
  visit?: { service: ServiceId; spaceIds: SpaceId[]; rooms: number; condition: ConditionId };
  plan?: SpacePlan[];
};

export type TuneUpOffer = {
  quote: Quote;
  suggestedOn: string;
  scheduledOn: string;
  business: string;
  /** Null until she has a business name the client can read. */
  handoff: Handoff | null;
};

export type TuneUpLinks = {
  text: string | null;
  mail: string | null;
  google: string | null;
  file: { filename: string; body: string } | null;
};

export function suggestTuneUpDay(doneOn: string, taken: readonly string[] = []): string {
  const busy = new Set(taken);
  let day = addDays(doneOn, TUNE_UP_WEEKS * 7);
  for (let tries = 0; tries < 8 && busy.has(day); tries += 1) day = addDays(day, 7);
  return day;
}

export function tuneUpOffer(
  job: TuneUpJob,
  settings: Settings,
  when: { today: string; taken?: readonly string[]; on?: string },
): { ok: true; offer: TuneUpOffer } | { ok: false; error: string } {
  const visit = job.visit;
  const priced = priceQuote(
    {
      service: "tune-up",
      spaceIds: visit ? [...visit.spaceIds] : [],
      rooms: visit?.rooms ?? 0,
      condition: visit?.condition ?? "typical",
      materials: [],
      ownedCreditCents: 0,
      town: job.town,
    },
    settings,
  );
  if (!priced.ok) return priced;

  const suggestedOn = suggestTuneUpDay(when.today, when.taken);
  const scheduledOn = when.on && isIsoDay(when.on) ? when.on : suggestedOn;
  const business = clientBusinessName(settings.businessName);
  const handoff: Handoff | null = business
    ? {
        clientName: job.clientName,
        email: job.email,
        phone: job.phone,
        town: job.town,
        serviceName: serviceName("tune-up"),
        scheduledOn,
        spoken: offerLines(job, priced.quote, scheduledOn, business),
        totalCents: priced.quote.totalCents,
        businessName: business,
      }
    : null;
  return { ok: true, offer: { quote: priced.quote, suggestedOn, scheduledOn, business, handoff } };
}

export function tuneUpLinks(handoff: Handoff): TuneUpLinks {
  const digits = handoff.phone.replace(/\D/g, "").length;
  return {
    text: digits >= 10 && digits <= 15 ? smsQuote(handoff) : null,
    mail: handoff.email.includes("@") ? mailtoQuote(handoff) : null,
    google: googleCalendarUrl(handoff),
    file: icsForQuote(handoff),
  };
}

export function longDate(iso: string): string {
  if (!isIsoDay(iso)) return iso;
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

function offerLines(job: TuneUpJob, quote: Quote, on: string, business: string): string[] {
  const first = job.clientName.trim().split(/\s+/)[0] || "there";
  const travel = quote.travelCents > 0 ? ", travel included" : "";
  return [
    `Hi ${first}, it's ${business}. Thank you for today.`,
    `To keep ${whatWeSetUp(job)} working, I offer a Seasonal Tune-Up: ${formatDays(quote.laborDays)} for ${formatMoney(quote.totalCents)}${travel}.`,
    `I could come back ${longDate(on)}. Want me to hold it?`,
    ...householdNote(job.plan ?? [], longDate(on)),
  ];
}

function whatWeSetUp(job: TuneUpJob): string {
  const ids = job.visit?.spaceIds ?? [];
  const service = job.visit?.service;
  if (ids.length !== 1 || service === "whole-home" || service === "move-in") return "everything we set up";
  if (ids[0] === "other") return "the room we set up";
  const name = SPACES.find((space) => space.id === ids[0])?.name ?? "";
  return name ? `your ${name.split(",")[0].toLowerCase()}` : "everything we set up";
}

function isIsoDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function addDays(iso: string, days: number): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return date.toISOString().slice(0, 10);
}
