// How a job is priced.
// Labor is one flat number, from labor days times the organizer's day rate.
// Bins are separate. Travel is free inside the towns the organizer lists.
// The quote stores the lines, so a saved job does not change when rates change later.

export const SERVICES = [
  { id: "reset", name: "The Reset", meta: "One space" },
  { id: "weekday-fix", name: "The Weekday Fix", meta: "The school morning" },
  { id: "whole-home", name: "Whole Home", meta: "Room by room" },
  { id: "move-in", name: "Move-In Ready", meta: "Unpack and set up" },
  { id: "dorm", name: "Dorm Room", meta: "Move-in day" },
  { id: "tune-up", name: "Seasonal Tune-Up", meta: "Half a day" },
] as const;

export type ServiceId = (typeof SERVICES)[number]["id"];

export const SPACES = [
  { id: "pantry", name: "Pantry", days: 1 },
  { id: "closet", name: "Closet", days: 1 },
  { id: "kids-closet", name: "Kids' closet", days: 1 },
  { id: "playroom", name: "Playroom", days: 1 },
  { id: "kitchen", name: "Kitchen, beyond the pantry", days: 1 },
  { id: "garage", name: "Garage", days: 1 },
  { id: "mudroom", name: "Mudroom", days: 0.75 },
  { id: "office", name: "Office", days: 0.75 },
  { id: "other", name: "Another room", days: 0.75 },
  { id: "drop-zone", name: "Drop zone", days: 0.5 },
  { id: "laundry", name: "Laundry", days: 0.5 },
  { id: "linen", name: "Linen closet", days: 0.5 },
  { id: "bedroom", name: "Bedroom", days: 0.5 },
  { id: "lunch", name: "Lunch station", days: 0.25 },
] as const;

export type SpaceId = (typeof SPACES)[number]["id"];

export const CONDITIONS = [
  { id: "kept-up", name: "Kept up", detail: "It had a system. It drifted.", factor: 0.75 },
  { id: "typical", name: "Typical", detail: "A normal amount for the room.", factor: 1 },
  { id: "no-system", name: "No system", detail: "Nothing has a home yet.", factor: 1.35 },
  { id: "packed", name: "Packed", detail: "More than one season of things.", factor: 1.6 },
] as const;

export type ConditionId = (typeof CONDITIONS)[number]["id"];

export const BIN_PRESETS = [
  { label: "Small open bin", unitCostCents: 800 },
  { label: "Medium open bin", unitCostCents: 1200 },
  { label: "Large open bin", unitCostCents: 1800 },
  { label: "Labels", unitCostCents: 600 },
] as const;

export const DEFAULT_TOWNS = [
  "Nashville",
  "Franklin",
  "Brentwood",
  "Nolensville",
  "Hendersonville",
  "Mount Juliet",
  "Gallatin",
  "Lebanon",
];

/** Labor days per room for a whole home or a move-in. Shown on the quote. */
export const DAYS_PER_ROOM = 0.75;

/** A dorm is quoted as one day, and condition cannot push it past a day and a half. */
export const DORM_CAP_DAYS = 1.5;

export type Settings = {
  businessName: string;
  dayRateCents: number;
  halfDayMinimum: boolean;
  roundToCents: number;
  binMarkupBps: number;
  travelFeeCents: number;
  serviceTowns: string[];
  comebackIncluded: boolean;
  donationsSameDay: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  businessName: "Neatly Nash",
  dayRateCents: 60000,
  halfDayMinimum: true,
  roundToCents: 2500,
  binMarkupBps: 0,
  travelFeeCents: 7500,
  serviceTowns: DEFAULT_TOWNS,
  comebackIncluded: true,
  donationsSameDay: true,
};

export type BinLine = {
  label: string;
  qty: number;
  unitCostCents: number;
};

export type QuoteInput = {
  service: ServiceId;
  spaceIds: SpaceId[];
  rooms: number;
  condition: ConditionId;
  bins: BinLine[];
  ownedCreditCents: number;
  town: string;
};

export type QuoteLine = {
  label: string;
  detail: string;
};

export type Quote = {
  laborCents: number;
  laborDays: number;
  binsCents: number;
  travelCents: number;
  totalCents: number;
  lines: QuoteLine[];
  spoken: string[];
  warnings: string[];
  calendarNote: string | null;
};

export type PriceResult = { ok: true; quote: Quote } | { ok: false; error: string };

const SERVICE_IDS = new Set<string>(SERVICES.map((service) => service.id));
const SPACE_IDS = new Set<string>(SPACES.map((space) => space.id));
const CONDITION_IDS = new Set<string>(CONDITIONS.map((condition) => condition.id));

export function isServiceId(value: string): value is ServiceId {
  return SERVICE_IDS.has(value);
}

export function defaultSpaces(service: ServiceId): SpaceId[] {
  if (service === "weekday-fix") return ["drop-zone", "mudroom", "laundry", "lunch"];
  if (service === "reset" || service === "tune-up") return ["pantry"];
  return [];
}

export function priceQuote(input: QuoteInput, settings: Settings): PriceResult {
  if (!isServiceId(input.service)) return { ok: false, error: "Pick a service." };
  const condition = CONDITIONS.find((item) => item.id === input.condition);
  if (!condition) return { ok: false, error: "Pick how full the space is." };

  const base = baseDays(input);
  if ("error" in base) return { ok: false, error: base.error };

  const lines: QuoteLine[] = base.parts.map((part) => ({ label: part, detail: "" }));
  let factor = condition.factor;
  if (input.service === "tune-up") {
    factor = 1 + (condition.factor - 1) * 0.5;
    lines.push({
      label: condition.name,
      detail: "A tune-up only moves halfway with how full the space is.",
    });
  } else if (factor !== 1) {
    lines.push({
      label: condition.name,
      detail: `×${trimNumber(factor)} because of how full it is.`,
    });
  } else {
    lines.push({ label: condition.name, detail: "No change to the days." });
  }

  let days = base.days * factor;
  const warnings: string[] = [];

  if (settings.halfDayMinimum && days > 0 && days < 0.5) {
    days = 0.5;
    lines.push({ label: "Half-day minimum", detail: "A visit is at least half a day." });
  }

  days = quarterUp(days);

  if (input.service === "dorm" && days > DORM_CAP_DAYS) {
    days = DORM_CAP_DAYS;
    lines.push({
      label: "Dorm cap",
      detail: "A dorm stays at a day and a half, even when it is packed.",
    });
  }

  if (!Number.isFinite(settings.dayRateCents) || settings.dayRateCents <= 0) {
    return { ok: false, error: "Set a day rate before pricing a job." };
  }

  let laborCents = Math.round(days * settings.dayRateCents);
  const step = settings.roundToCents;
  if (step > 1) {
    const rounded = roundUp(laborCents, step);
    if (rounded !== laborCents) {
      lines.push({
        label: "Rounded up",
        detail: `Labor rounds up to the next ${formatMoney(step)}.`,
      });
      laborCents = rounded;
    }
  }

  const bins = priceBins(input, settings);
  if ("error" in bins) return { ok: false, error: bins.error };
  if (bins.detail) lines.push({ label: "Bins and labels", detail: bins.detail });

  const travel = priceTravel(input.town, settings);
  if (travel.warning) warnings.push(travel.warning);
  if (travel.detail) lines.push({ label: "Travel", detail: travel.detail });

  const spoken = spokenLines({
    laborCents,
    laborDays: days,
    binsCents: bins.cents,
    travelCents: travel.cents,
    town: input.town.trim(),
    inArea: travel.inArea,
    settings,
  });

  return {
    ok: true,
    quote: {
      laborCents,
      laborDays: days,
      binsCents: bins.cents,
      travelCents: travel.cents,
      totalCents: laborCents + bins.cents + travel.cents,
      lines,
      spoken,
      warnings,
      calendarNote: calendarNote(input.service, days),
    },
  };
}

function baseDays(input: QuoteInput): { days: number; parts: string[] } | { error: string } {
  if (input.service === "whole-home" || input.service === "move-in") {
    if (!Number.isInteger(input.rooms) || input.rooms < 1 || input.rooms > 20) {
      return { error: "Enter how many rooms, from 1 to 20." };
    }
    const name = input.service === "whole-home" ? "Whole home" : "Move-in";
    return {
      days: input.rooms * DAYS_PER_ROOM,
      parts: [`${name}, ${input.rooms} rooms at ${trimNumber(DAYS_PER_ROOM)} labor day each`],
    };
  }

  if (input.service === "dorm") {
    return { days: 1, parts: ["Dorm closet, desk, and storage"] };
  }

  if (input.service === "tune-up") {
    const picked = pickedSpaces(input.spaceIds);
    const name = picked[0]?.name ?? "One space";
    return { days: 0.5, parts: [`Seasonal tune-up, ${name.toLowerCase()}`] };
  }

  const picked = pickedSpaces(input.spaceIds);
  if (picked.length === 0) return { error: "Pick at least one space." };
  if (input.service === "reset" && picked.length > 1) {
    return { error: "The Reset is one space. For more than one, use another service." };
  }
  return {
    days: picked.reduce((sum, space) => sum + space.days, 0),
    parts: picked.map((space) => `${space.name}, ${formatDays(space.days)}`),
  };
}

function pickedSpaces(ids: readonly string[]) {
  const unique = [...new Set(ids)];
  return unique
    .map((id) => SPACES.find((space) => space.id === id))
    .filter((space): space is (typeof SPACES)[number] => Boolean(space));
}

function priceBins(
  input: QuoteInput,
  settings: Settings,
): { cents: number; detail: string } | { error: string } {
  if (input.bins.length > 20) return { error: "A quote can list up to 20 bin lines." };
  let subtotal = 0;
  for (const line of input.bins) {
    if (!Number.isInteger(line.qty) || line.qty < 0 || line.qty > 99) {
      return { error: "Bin quantities have to be whole numbers from 0 to 99." };
    }
    if (!Number.isInteger(line.unitCostCents) || line.unitCostCents < 0 || line.unitCostCents > 100000) {
      return { error: "Check the bin costs. Each one should be between $0 and $1,000." };
    }
    subtotal += line.qty * line.unitCostCents;
  }
  if (!Number.isInteger(input.ownedCreditCents) || input.ownedCreditCents < 0) {
    return { error: "The credit for bins they already own can't be negative." };
  }
  const markup = Math.round((subtotal * settings.binMarkupBps) / 10000);
  const cents = Math.max(0, subtotal + markup - input.ownedCreditCents);
  if (subtotal === 0 && input.ownedCreditCents === 0) return { cents: 0, detail: "" };

  const bits: string[] = [];
  if (settings.binMarkupBps === 0) bits.push("at cost, no markup");
  else bits.push(`includes ${trimNumber(settings.binMarkupBps / 100)}% markup`);
  if (input.ownedCreditCents > 0) bits.push(`${formatMoney(input.ownedCreditCents)} credit for what they already own`);
  return { cents, detail: bits.join(", ") };
}

function priceTravel(
  town: string,
  settings: Settings,
): { cents: number; inArea: boolean | null; detail: string; warning?: string } {
  const cleaned = town.trim();
  if (cleaned === "") {
    return {
      cents: 0,
      inArea: null,
      detail: "",
      warning: "Add a town to know whether this job has a travel fee.",
    };
  }
  const inArea = townInServiceArea(cleaned, settings.serviceTowns);
  if (inArea) {
    return { cents: 0, inArea: true, detail: `${cleaned} is inside the service area.` };
  }
  return {
    cents: Math.max(0, settings.travelFeeCents),
    inArea: false,
    detail: `${cleaned} is outside the towns with no travel fee.`,
  };
}

export function townInServiceArea(town: string, serviceTowns: readonly string[]): boolean {
  const wanted = normTown(town);
  if (wanted === "") return false;
  return serviceTowns.some((candidate) => normTown(candidate) === wanted);
}

function normTown(value: string): string {
  let town = value.toLowerCase().replace(/\./g, " ").replace(/,/g, " ").replace(/\s+/g, " ").trim();
  town = town.replace(/\b(tn|tennessee)\b/g, "").trim();
  town = town.replace(/^mt\b/, "mount");
  return town.replace(/\s+/g, " ").trim();
}

function calendarNote(service: ServiceId, days: number): string | null {
  if (service === "whole-home" && days >= 3) {
    return "On the calendar this is about 4 to 6 weeks, so the house stays livable. The price is for the labor days, not the weeks.";
  }
  if (service === "move-in") {
    return "Unpack and set up before the garage becomes the place everything lives.";
  }
  if (service === "dorm") {
    return "One visit during move-in week. Closet, desk, and storage.";
  }
  if (service === "reset" && days > 1) {
    return "Most single spaces fit in a day. This one runs longer because of how full it is.";
  }
  return null;
}

function spokenLines(args: {
  laborCents: number;
  laborDays: number;
  binsCents: number;
  travelCents: number;
  town: string;
  inArea: boolean | null;
  settings: Settings;
}): string[] {
  const lines = [`The job is ${formatMoney(args.laborCents)}. That's ${formatDays(args.laborDays)}.`];
  if (args.binsCents > 0) {
    const how = args.settings.binMarkupBps === 0 ? ", at cost" : "";
    lines.push(
      `Bins and labels are about ${formatMoney(args.binsCents)}${how}. I'll send the list before I buy anything.`,
    );
  } else {
    lines.push("No bins on this quote. We'll use what you already own, and I'll add a list if we need anything.");
  }
  if (args.inArea === true) lines.push(`No travel fee. ${args.town} is in my regular service area.`);
  if (args.inArea === false && args.travelCents > 0) {
    lines.push(`Travel is ${formatMoney(args.travelCents)}, since ${args.town} is outside my usual towns.`);
  }
  if (args.settings.donationsSameDay) lines.push("Anything you don't keep leaves with me the same day.");
  if (args.settings.comebackIncluded) lines.push("If it doesn't hold, I come back and fix it.");
  return lines;
}

function quarterUp(days: number): number {
  return Math.ceil(days * 4 - 1e-9) / 4;
}

function roundUp(cents: number, step: number): number {
  return Math.ceil(cents / step - 1e-9) * step;
}

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  const dollars = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const body = dollars.toLocaleString("en-US");
  if (remainder === 0) return `${sign}$${body}`;
  return `${sign}$${body}.${String(remainder).padStart(2, "0")}`;
}

export function formatDays(days: number): string {
  if (days === 0.25) return "a quarter day";
  if (days === 0.5) return "half a day";
  if (days === 0.75) return "three quarters of a day";
  if (days === 1) return "1 day";
  if (Number.isInteger(days)) return `${days} days`;
  return `${trimNumber(days)} days`;
}

function trimNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function parseQuoteInput(value: unknown): QuoteInput | { error: string } {
  if (!value || typeof value !== "object") return { error: "The quote was empty." };
  const body = value as Record<string, unknown>;
  if (typeof body.service !== "string" || !isServiceId(body.service)) return { error: "Pick a service." };
  if (typeof body.condition !== "string" || !CONDITION_IDS.has(body.condition)) {
    return { error: "Pick how full the space is." };
  }
  const spaceIds: SpaceId[] = [];
  if (Array.isArray(body.spaceIds)) {
    for (const id of body.spaceIds) {
      if (typeof id === "string" && SPACE_IDS.has(id)) spaceIds.push(id as SpaceId);
    }
  }
  const rooms = Number(body.rooms ?? 6);
  const bins: BinLine[] = [];
  if (Array.isArray(body.bins)) {
    for (const line of body.bins) {
      if (!line || typeof line !== "object") continue;
      const item = line as Record<string, unknown>;
      const label = typeof item.label === "string" ? item.label.trim().slice(0, 80) : "";
      const qty = Number(item.qty);
      const unitCostCents = Number(item.unitCostCents);
      if (label === "" || qty === 0) continue;
      bins.push({ label, qty, unitCostCents });
    }
  }
  return {
    service: body.service,
    spaceIds,
    rooms: Number.isFinite(rooms) ? Math.round(rooms) : 0,
    condition: body.condition as ConditionId,
    bins,
    ownedCreditCents: Number(body.ownedCreditCents ?? 0) || 0,
    town: typeof body.town === "string" ? body.town.trim().slice(0, 80) : "",
  };
}

export function serviceName(id: string): string {
  return SERVICES.find((service) => service.id === id)?.name ?? id;
}
