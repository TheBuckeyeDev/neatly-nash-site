import { DEFAULT_SETTINGS, type Settings } from "./pricing";

export function parseSettings(value: unknown): Settings | { error: string } {
  if (!value || typeof value !== "object") return { error: "Rates were empty." };
  const body = value as Record<string, unknown>;
  const businessName = cleanText(body.businessName, 80);
  if (businessName === "") return { error: "The business needs a name." };

  const dayRateCents = whole(body.dayRateCents);
  if (dayRateCents < 10000 || dayRateCents > 500000) {
    return { error: "The day rate should be between $100 and $5,000." };
  }

  const roundToCents = whole(body.roundToCents);
  if (![0, 100, 500, 2500].includes(roundToCents)) {
    return { error: "Round labor to the next $1, the next $5, the next $25, or not at all." };
  }

  const binMarkupBps = whole(body.binMarkupBps);
  if (binMarkupBps < 0 || binMarkupBps > 5000) {
    return { error: "Bin markup should be between 0% and 50%." };
  }

  const travelFeeCents = whole(body.travelFeeCents);
  if (travelFeeCents < 0 || travelFeeCents > 50000) {
    return { error: "The travel fee should be between $0 and $500." };
  }

  const towns = parseTowns(body.serviceTowns);
  if ("error" in towns) return towns;

  return {
    businessName,
    dayRateCents,
    halfDayMinimum: Boolean(body.halfDayMinimum),
    roundToCents,
    binMarkupBps,
    travelFeeCents,
    serviceTowns: towns.towns,
    comebackIncluded: Boolean(body.comebackIncluded),
    donationsSameDay: Boolean(body.donationsSameDay),
  };
}

export function settingsFromRow(row: {
  business_name: string;
  day_rate_cents: number;
  half_day_minimum: boolean;
  round_to_cents: number;
  bin_markup_bps: number;
  travel_fee_cents: number;
  service_towns: string;
  comeback_included: boolean;
  donations_same_day: boolean;
} | undefined): Settings {
  if (!row) return { ...DEFAULT_SETTINGS, serviceTowns: [...DEFAULT_SETTINGS.serviceTowns] };
  let towns: string[] = [];
  try {
    const parsed = JSON.parse(row.service_towns) as unknown;
    if (Array.isArray(parsed)) towns = parsed.filter((town): town is string => typeof town === "string");
  } catch {
    towns = [];
  }
  return {
    businessName: row.business_name,
    dayRateCents: row.day_rate_cents,
    halfDayMinimum: row.half_day_minimum,
    roundToCents: row.round_to_cents,
    binMarkupBps: row.bin_markup_bps,
    travelFeeCents: row.travel_fee_cents,
    serviceTowns: towns,
    comebackIncluded: row.comeback_included,
    donationsSameDay: row.donations_same_day,
  };
}

function parseTowns(value: unknown): { towns: string[] } | { error: string } {
  const source = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,]/)
      : [];
  const towns: string[] = [];
  for (const item of source) {
    if (typeof item !== "string") continue;
    const town = item.trim().replace(/\s+/g, " ");
    if (town === "" || towns.some((existing) => existing.toLowerCase() === town.toLowerCase())) continue;
    if (town.length > 40) return { error: "Town names should be 40 characters or less." };
    towns.push(town);
  }
  if (towns.length > 40) return { error: "List up to 40 towns." };
  return { towns };
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function whole(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return Number.NaN;
  return Math.round(number);
}

export const JOB_STATUSES = [
  { id: "walkthrough", name: "Walkthrough" },
  { id: "quoted", name: "Quoted" },
  { id: "booked", name: "Booked" },
  { id: "in_progress", name: "In progress" },
  { id: "done", name: "Done" },
  { id: "tune_up", name: "Tune-up due" },
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number]["id"];

const STATUS_IDS = new Set<string>(JOB_STATUSES.map((status) => status.id));

export function isJobStatus(value: string): value is JobStatus {
  return STATUS_IDS.has(value);
}

export function cleanPerson(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanDate(value: unknown): string | null | { error: string } {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { error: "Use a real date." };
  }
  return value;
}
