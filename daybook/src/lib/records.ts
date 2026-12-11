import { clientBusinessName } from "./handoff";

export type PhotoRelease = "dont_post" | "post_no_names" | "post_tag";

export function cleanPhotoRelease(value: unknown): PhotoRelease {
  if (value === "post_no_names" || value === "post_tag") return value;
  return "dont_post";
}
import { JOB_STATES, isJobState, stateName, type JobState } from "./jobstate";
import { DEFAULT_HOURS_PER_DAY, DEFAULT_SETTINGS, MATERIALS, defaultMaterialCosts, type Settings } from "./pricing";

export function parseSettings(value: unknown): Settings | { error: string } {
  if (!value || typeof value !== "object") return { error: "Rates were empty." };
  const body = value as Record<string, unknown>;
  // Blank means she hasn't named the business yet. The app asks her instead of filling one in.
  const businessName = clientBusinessName(cleanText(body.businessName, 80));

  const dayRateCents = whole(body.dayRateCents);
  if (dayRateCents < 10000 || dayRateCents > 500000) {
    return { error: "The day rate should be between $100 and $5,000." };
  }

  const hoursPerDay = hoursOrDefault(body.hoursPerDay);
  if (hoursPerDay === null) return { error: "A working day should be between 4 and 12 hours." };

  const roundToCents = whole(body.roundToCents);
  if (![0, 100, 500, 2500].includes(roundToCents)) {
    return { error: "Round labor to the next $1, the next $5, the next $25, or not at all." };
  }

  const binMarkupBps = whole(body.binMarkupBps);
  if (binMarkupBps < 0 || binMarkupBps > 5000) {
    return { error: "Material markup should be between 0% and 50%." };
  }

  const travelFeeCents = whole(body.travelFeeCents);
  if (travelFeeCents < 0 || travelFeeCents > 50000) {
    return { error: "The travel fee should be between $0 and $500." };
  }

  const towns = parseTowns(body.serviceTowns);
  if ("error" in towns) return towns;
  const materialCosts = parseMaterialCosts(body.materialCosts);
  if ("error" in materialCosts) return materialCosts;

  const depositPercent = wholeOrDefault(body.depositPercent, 50);
  if (depositPercent < 10 || depositPercent > 100) return { error: "The deposit should be between 10% and 100%." };

  const cancelWindowHours = wholeOrDefault(body.cancelWindowHours, 48);
  if (cancelWindowHours < 12 || cancelWindowHours > 168) return { error: "The cancel window should be between 12 hours and 7 days." };

  return {
    businessName,
    dayRateCents,
    halfDayMinimum: Boolean(body.halfDayMinimum),
    roundToCents,
    binMarkupBps,
    travelFeeCents,
    serviceTowns: towns.towns,
    materialCosts: materialCosts.costs,
    comebackIncluded: Boolean(body.comebackIncluded),
    donationsSameDay: Boolean(body.donationsSameDay),
    measuredFactor: paceOrDefault(body.measuredFactor),
    hoursPerDay,
    depositPercent,
    cancelWindowHours,
    cancelKeepsDeposit: body.cancelKeepsDeposit === false ? false : true,
    smsA2pRegistered: body.smsA2pRegistered === true,
  };
}

function wholeOrDefault(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === "") return fallback;
  return whole(value);
}

/** Missing means 8. Anything else has to be a real working day, in half hours. */
function hoursOrDefault(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return DEFAULT_HOURS_PER_DAY;
  const hours = Math.round(Number(value) * 2) / 2;
  if (!Number.isFinite(hours) || hours < 4 || hours > 12) return null;
  return hours;
}

function paceOrDefault(value: unknown): number {
  if (value === undefined || value === null || value === "") return 1;
  const number = Number(value);
  if (!Number.isFinite(number)) return 1;
  return Math.min(2, Math.max(0.5, Math.round(number * 100) / 100));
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
  material_costs?: string;
  hours_per_day?: number | string | null;
} | undefined): Settings {
  if (!row) {
    return {
      ...DEFAULT_SETTINGS,
      serviceTowns: [...DEFAULT_SETTINGS.serviceTowns],
      materialCosts: defaultMaterialCosts(),
    };
  }
  let towns: string[] = [];
  try {
    const parsed = JSON.parse(row.service_towns) as unknown;
    if (Array.isArray(parsed)) towns = parsed.filter((town): town is string => typeof town === "string");
  } catch {
    towns = [];
  }
  return {
    businessName: clientBusinessName(row.business_name),
    dayRateCents: row.day_rate_cents,
    halfDayMinimum: row.half_day_minimum,
    roundToCents: row.round_to_cents,
    binMarkupBps: row.bin_markup_bps,
    travelFeeCents: row.travel_fee_cents,
    serviceTowns: towns,
    materialCosts: costsFromRow(row.material_costs),
    comebackIncluded: row.comeback_included,
    donationsSameDay: row.donations_same_day,
    measuredFactor: 1,
    hoursPerDay: hoursOrDefault(row.hours_per_day) ?? DEFAULT_HOURS_PER_DAY,
    depositPercent: DEFAULT_SETTINGS.depositPercent,
    cancelWindowHours: DEFAULT_SETTINGS.cancelWindowHours,
    cancelKeepsDeposit: DEFAULT_SETTINGS.cancelKeepsDeposit,
    smsA2pRegistered: DEFAULT_SETTINGS.smsA2pRegistered,
  };
}

function parseMaterialCosts(value: unknown): { costs: Record<string, number> } | { error: string } {
  const costs = defaultMaterialCosts();
  if (value === undefined || value === null || value === "") return { costs };
  if (typeof value !== "object" || Array.isArray(value)) return { error: "Material costs should be a list of prices." };
  for (const item of MATERIALS) {
    const raw = (value as Record<string, unknown>)[item.id];
    if (raw === undefined) continue;
    const cents = whole(raw);
    if (cents < 0 || cents > 100000) return { error: `${item.name} should cost between $0 and $1,000.` };
    costs[item.id] = cents;
  }
  return { costs };
}

function costsFromRow(raw: string | undefined): Record<string, number> {
  const costs = defaultMaterialCosts();
  if (!raw) return costs;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return costs;
    for (const item of MATERIALS) {
      const cents = (parsed as Record<string, unknown>)[item.id];
      if (typeof cents === "number" && Number.isInteger(cents) && cents >= 0 && cents <= 100000) costs[item.id] = cents;
    }
  } catch {
    return costs;
  }
  return costs;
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

export const JOB_STATUSES: readonly { id: JobState; name: string }[] = JOB_STATES.map((id) => ({ id, name: stateName(id) }));

/** Words older books saved. They still load, and are read as the state they meant. */
const LEGACY_STATUSES = new Set(["walkthrough", "quoted", "booked", "tune_up"]);

export type JobStatus = string;

export function isJobStatus(value: string): value is JobStatus {
  return isJobState(value) || LEGACY_STATUSES.has(value);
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
