// How a job is priced.
// Labor is one flat number, from labor days times the organizer's day rate.
// Materials are separate, at the organizer's cost. Travel is free inside the towns they list.
// The quote stores the lines, so a saved job does not change when rates change later.

export const SERVICES = [
  { id: "reset", name: "The Reset", meta: "One space" },
  { id: "weekday-fix", name: "The Weekday Fix", meta: "The school morning" },
  { id: "whole-home", name: "Whole Home", meta: "Room by room" },
  { id: "move-in", name: "Move-In Ready", meta: "Unpack and set up" },
  { id: "dorm", name: "Dorm Room", meta: "Move-in day" },
  { id: "tune-up", name: "Seasonal Tune-Up", meta: "Half a day" },
  { id: "virtual", name: "Video session", meta: "1 or 3 hours" },
  { id: "diy", name: "A written plan", meta: "Groups and a product list" },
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

export const MATERIALS = [
  { id: "bin-small", name: "Small open bin", unit: "each", defaultCents: 800 },
  { id: "bin-medium", name: "Medium open bin", unit: "each", defaultCents: 1200 },
  { id: "bin-large", name: "Large open bin", unit: "each", defaultCents: 1800 },
  { id: "basket", name: "Basket", unit: "each", defaultCents: 1400 },
  { id: "hangers", name: "Slim hangers", unit: "pack of 25", defaultCents: 1200 },
  { id: "hooks", name: "Hook", unit: "each", defaultCents: 300 },
  { id: "dividers", name: "Drawer dividers", unit: "set", defaultCents: 1000 },
  { id: "liner", name: "Shelf liner", unit: "shelf", defaultCents: 400 },
  { id: "labels", name: "Labels", unit: "sheet", defaultCents: 600 },
] as const;

export type MaterialId = (typeof MATERIALS)[number]["id"];

/** Labels are one sheet for the job, not one sheet per space. */
const ONCE_PER_JOB = new Set<string>(["labels"]);

const PER_SPACE: Record<SpaceId, Partial<Record<MaterialId, number>>> = {
  pantry: { "bin-medium": 4, "bin-large": 2, labels: 1 },
  closet: { "bin-medium": 2, hangers: 1, dividers: 1, labels: 1 },
  "kids-closet": { "bin-medium": 3, hangers: 1, dividers: 1, labels: 1 },
  playroom: { "bin-small": 6, "bin-medium": 2, labels: 1 },
  kitchen: { "bin-small": 2, "bin-medium": 4, labels: 1 },
  garage: { "bin-large": 4, "bin-medium": 2, labels: 1 },
  mudroom: { hooks: 4, "bin-small": 4, labels: 1 },
  office: { "bin-medium": 2, labels: 1 },
  other: { "bin-medium": 2, labels: 1 },
  "drop-zone": { hooks: 4, "bin-small": 2, labels: 1 },
  laundry: { "bin-medium": 2, labels: 1 },
  linen: { "bin-medium": 4, labels: 1 },
  bedroom: { "bin-medium": 2, hangers: 1 },
  lunch: { "bin-small": 2, labels: 1 },
};

const PER_ROOM: Partial<Record<MaterialId, number>> = { "bin-medium": 2, labels: 1 };
const DORM_MATERIALS: Partial<Record<MaterialId, number>> = { "bin-medium": 2, hangers: 1, hooks: 4, labels: 1 };
const TUNE_MATERIALS: Partial<Record<MaterialId, number>> = { labels: 1 };

export function defaultMaterialCosts(): Record<string, number> {
  return Object.fromEntries(MATERIALS.map((item) => [item.id, item.defaultCents]));
}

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

/** The least the edit adds: a quarter day to decide what goes and get it out the door. */
export const DONATE_DAYS = 0.25;

/** Color order adds a quarter day. It's optional, and off until she turns it on. */
export const COLOR_ORDER_DAYS = 0.25;

/** The edit's share of the room's days. A fuller room has more to let go of. */
export const EDIT_SHARE: Record<ConditionId, number> = { "kept-up": 0.1, typical: 0.2, "no-system": 0.3, packed: 0.4 };

/** Days the edit adds to a room, in quarter days, never under a quarter day. */
export function editDays(baseDays: number, condition: ConditionId): number {
  const share = EDIT_SHARE[condition] ?? EDIT_SHARE.typical;
  return Math.max(DONATE_DAYS, quarterUp(baseDays * share));
}

export type Settings = {
  businessName: string;
  dayRateCents: number;
  halfDayMinimum: boolean;
  roundToCents: number;
  binMarkupBps: number;
  travelFeeCents: number;
  serviceTowns: string[];
  materialCosts: Record<string, number>;
  comebackIncluded: boolean;
  donationsSameDay: boolean;
  /** 1 until finished jobs say otherwise. She turns it on from the desk. */
  measuredFactor: number;
  /** Hours in her working day. The hourly figure is the day rate over these hours; the price is still days × day rate. */
  hoursPerDay: number;
  /** Percent of the total that holds the day. Default 50. */
  depositPercent: number;
  /** Hours before the visit she needs to cancel without losing the deposit. Default 48. */
  cancelWindowHours: number;
  /** When true, canceling inside the window keeps the deposit. */
  cancelKeepsDeposit: boolean;
  /** She marked her business line registered for A2P texting. Sending still uses native sms in this version. */
  smsA2pRegistered: boolean;
};

export const DEFAULT_HOURS_PER_DAY = 8;

export const DEFAULT_SETTINGS: Settings = {
  businessName: "",
  dayRateCents: 60000,
  halfDayMinimum: true,
  roundToCents: 2500,
  binMarkupBps: 0,
  travelFeeCents: 7500,
  serviceTowns: DEFAULT_TOWNS,
  materialCosts: defaultMaterialCosts(),
  comebackIncluded: true,
  donationsSameDay: true,
  measuredFactor: 1,
  hoursPerDay: DEFAULT_HOURS_PER_DAY,
  depositPercent: 50,
  cancelWindowHours: 48,
  cancelKeepsDeposit: true,
  smsA2pRegistered: false,
};

export type MaterialLine = {
  id: string;
  label: string;
  qty: number;
  unitCostCents: number;
};

export type QuoteInput = {
  service: ServiceId;
  spaceIds: SpaceId[];
  rooms: number;
  condition: ConditionId;
  materials: MaterialLine[];
  ownedCreditCents: number;
  town: string;
  donate?: boolean;
  /** Line things up by color inside the groups. Adds a little time. */
  colorOrder?: boolean;
  /** When more than one, the price is organizers times the days. One is the day rate as usual. */
  organizers?: number;
};

export type QuoteLine = {
  label: string;
  detail: string;
};

export type Quote = {
  laborCents: number;
  laborDays: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  lines: QuoteLine[];
  spoken: string[];
  warnings: string[];
  calendarNote: string | null;
  /** Why finished jobs moved the days, for the line on the card. */
  paceNote: string | null;
};

export type PriceResult = { ok: true; quote: Quote } | { ok: false; error: string };

const SERVICE_IDS = new Set<string>(SERVICES.map((service) => service.id));
const SPACE_IDS = new Set<string>(SPACES.map((space) => space.id));
const CONDITION_IDS = new Set<string>(CONDITIONS.map((condition) => condition.id));

export function isServiceId(value: string): value is ServiceId {
  return SERVICE_IDS.has(value);
}

export function isSpaceId(value: string): value is SpaceId {
  return SPACE_IDS.has(value);
}

export function isConditionId(value: string): value is ConditionId {
  return CONDITION_IDS.has(value);
}

export function defaultSpaces(service: ServiceId): SpaceId[] {
  if (service === "weekday-fix") return ["drop-zone", "mudroom", "laundry", "lunch"];
  if (service === "reset" || service === "tune-up") return ["pantry"];
  return [];
}

/** A kind's pace, when given, takes the place of `settings.measuredFactor` for this quote. */
export function priceQuote(input: QuoteInput, settings: Settings, measured: KindPace | null = null): PriceResult {
  if (!isServiceId(input.service)) return { ok: false, error: "Pick a service." };
  const condition = CONDITIONS.find((item) => item.id === input.condition);
  if (!condition) return { ok: false, error: "Pick how full the space is." };

  const base = baseDays(input);
  if ("error" in base) return { ok: false, error: base.error };

  const lines: QuoteLine[] = base.parts.map((part) => ({ label: part, detail: "" }));
  const factor = conditionFactor(input.service, condition);
  if (input.service === "tune-up") {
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

  let worked = base.days * factor;
  const flat = input.service === "virtual" || input.service === "diy";
  if (input.service === "virtual" && settings.hoursPerDay > 0) worked = (base.days * 8) / settings.hoursPerDay;
  if (input.donate === true && !flat) {
    const edit = editDays(base.days, condition.id);
    worked += edit;
    lines.push({ label: "Edit", detail: `+${formatDays(edit)} to decide what goes and get it out. More when it's full.` });
  }
  const organizers = input.organizers && input.organizers > 1 ? Math.min(8, Math.round(input.organizers)) : 1;
  if (organizers > 1) {
    worked *= organizers;
    lines.push({ label: "Crew", detail: `${organizers} organizers, so the days are counted once each.` });
  }
  if (input.colorOrder === true && !flat) {
    worked += COLOR_ORDER_DAYS;
    lines.push({ label: "Color order", detail: `+${formatDays(COLOR_ORDER_DAYS)} to line things up by color.` });
  }

  const pace = clampPace(measured ? measured.factor : settings.measuredFactor);
  let days = worked * pace;
  const warnings: string[] = [];
  let paceNote: string | null = null;
  if (measured) {
    paceNote = paceSentence({ ...measured, factor: pace });
    lines.push({ label: `From ${measured.jobs} finished ${measured.name}`, detail: paceNote });
  } else if (pace !== 1) {
    paceNote = `×${trimNumber(pace)} from how long the work has taken.`;
    lines.push({ label: "From finished jobs", detail: paceNote });
  }

  if (settings.halfDayMinimum && input.service !== "virtual" && days > 0 && days < 0.5) {
    days = 0.5;
    lines.push({ label: "Half-day minimum", detail: "A visit is at least half a day." });
  }

  if (input.service !== "virtual") days = quarterUp(days);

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

  const materials = priceMaterials(input, settings);
  if ("error" in materials) return { ok: false, error: materials.error };
  for (const item of materials.items) lines.push(item);
  if (materials.detail) lines.push({ label: "Materials", detail: materials.detail });

  const travel = priceTravel(input.town, settings);
  if (travel.warning) warnings.push(travel.warning);
  if (travel.detail) lines.push({ label: "Travel", detail: travel.detail });

  const spoken = spokenLines({
    laborCents,
    laborDays: days,
    materialsCents: materials.cents,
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
      materialsCents: materials.cents,
      travelCents: travel.cents,
      totalCents: laborCents + materials.cents + travel.cents,
      lines,
      spoken,
      warnings,
      calendarNote: calendarNote(input.service, days),
      paceNote,
    },
  };
}

function conditionFactor(service: ServiceId, condition: (typeof CONDITIONS)[number]): number {
  return service === "tune-up" ? 1 + (condition.factor - 1) * 0.5 : condition.factor;
}

function baseDays(input: VisitShape): { days: number; parts: string[] } | { error: string } {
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

  if (input.service === "virtual") {
    const hours = input.rooms === 3 ? 3 : 1;
    return { days: hours / 8, parts: [`Video session, ${hours} ${hours === 1 ? "hour" : "hours"}`] };
  }

  if (input.service === "diy") {
    return { days: 0.5, parts: ["A written plan: the groups, the product list, and where things go"] };
  }

  if (input.service === "tune-up") {
    const picked = pickedSpaces(input.spaceIds);
    const name = picked[0]?.name ?? "One space";
    return { days: 0.5, parts: [`Seasonal tune-up, ${name.toLowerCase()}`] };
  }

  const picked = pickedSpaces(input.spaceIds);
  if (picked.length === 0) return { error: "Pick at least one space." };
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

export function suggestMaterials(
  input: Pick<QuoteInput, "service" | "spaceIds" | "rooms">,
  settings: Settings,
): MaterialLine[] {
  const counts = new Map<string, number>();
  const add = (id: string, qty: number) => {
    if (qty <= 0) return;
    const previous = counts.get(id) ?? 0;
    counts.set(id, ONCE_PER_JOB.has(id) ? Math.max(previous, qty) : previous + qty);
  };
  const apply = (recipe: Partial<Record<MaterialId, number>>, times = 1) => {
    for (const [id, qty] of Object.entries(recipe)) add(id, (qty ?? 0) * times);
  };

  if (input.service === "virtual" || input.service === "diy") {
    /* A call or a written plan brings no bins. */
  } else if (input.service === "dorm") apply(DORM_MATERIALS);
  else if (input.service === "tune-up") apply(TUNE_MATERIALS);
  else if (input.service === "whole-home" || input.service === "move-in") {
    const rooms = Number.isInteger(input.rooms) ? input.rooms : 0;
    apply(PER_ROOM, Math.max(0, rooms));
  } else {
    for (const space of pickedSpaces(input.spaceIds)) apply(PER_SPACE[space.id]);
  }

  return MATERIALS.flatMap((item) => {
    const qty = counts.get(item.id) ?? 0;
    if (qty === 0) return [];
    return [{ id: item.id, label: item.name, qty, unitCostCents: materialUnitCost(settings, item.id) }];
  });
}

export function materialUnitCost(settings: Settings, id: string): number {
  const override = settings.materialCosts?.[id];
  if (Number.isInteger(override) && override >= 0) return override;
  return MATERIALS.find((item) => item.id === id)?.defaultCents ?? 0;
}

function priceMaterials(
  input: QuoteInput,
  settings: Settings,
): { cents: number; detail: string; items: QuoteLine[] } | { error: string } {
  if (input.materials.length > 24) return { error: "A quote can list up to 24 materials." };
  let subtotal = 0;
  const items: QuoteLine[] = [];
  for (const line of input.materials) {
    if (!Number.isInteger(line.qty) || line.qty < 0 || line.qty > 99) {
      return { error: "Material quantities have to be whole numbers from 0 to 99." };
    }
    if (!Number.isFinite(line.unitCostCents)) return { error: "Enter a dollar amount." };
    if (!Number.isInteger(line.unitCostCents) || line.unitCostCents < 0 || line.unitCostCents > 100000) {
      return { error: "Check the material costs. Each one should be between $0 and $1,000." };
    }
    if (line.qty === 0) continue;
    subtotal += line.qty * line.unitCostCents;
    const catalog = MATERIALS.find((item) => item.id === line.id);
    const unit = catalog ? ` ${catalog.unit}` : "";
    items.push({
      label: line.label,
      detail: `${line.qty}${unit} at ${formatMoney(line.unitCostCents)}`,
    });
  }
  if (!Number.isFinite(input.ownedCreditCents)) return { error: "Enter a dollar amount." };
  if (!Number.isInteger(input.ownedCreditCents) || input.ownedCreditCents < 0) {
    return { error: "The credit for materials they already own can't be negative." };
  }
  const markup = Math.round((subtotal * settings.binMarkupBps) / 10000);
  const cents = Math.max(0, subtotal + markup - input.ownedCreditCents);
  if (subtotal === 0 && input.ownedCreditCents === 0) return { cents: 0, detail: "", items: [] };

  const bits: string[] = [];
  if (settings.binMarkupBps === 0) bits.push("at cost, no markup");
  else bits.push(`includes ${trimNumber(settings.binMarkupBps / 100)}% markup`);
  if (input.ownedCreditCents > 0) bits.push(`${formatMoney(input.ownedCreditCents)} credit for what they already own`);
  return { cents, detail: bits.join(", "), items };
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

/** What she says while the client is looking at the phone. Two sentences. */
function spokenLines(args: {
  laborCents: number;
  laborDays: number;
  materialsCents: number;
  travelCents: number;
  town: string;
  inArea: boolean | null;
  settings: Settings;
}): string[] {
  const job = `The job is ${formatMoney(args.laborCents)}.`;
  const travel =
    args.inArea === false && args.travelCents > 0 ? ` Travel is ${formatMoney(args.travelCents)}.` : "";
  if (args.materialsCents > 0) {
    const how = args.settings.binMarkupBps === 0 ? ", at cost" : "";
    return [
      job,
      `Materials are about ${formatMoney(args.materialsCents)}${how}.${travel} I'll send the list before I buy anything.`,
    ];
  }
  return [job, `We'll use what you already own.${travel}`];
}

/** The promise under the price, in her voice, not part of the two sentences. */
export function clientPromise(settings: Settings): string {
  const lines: string[] = [];
  if (settings.donationsSameDay) lines.push("I haul donations the same day.");
  else lines.push("Donations are bagged for you to drop off. I don't haul them.");
  if (settings.comebackIncluded) lines.push("If it doesn't hold, I come back.");
  return lines.join(" ");
}

export function clampPace(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(2, Math.max(0.5, Math.round(value * 100) / 100));
}

/** Actual days divided by quoted days. Null until at least one finished job has both. */
export function paceFromJobs(jobs: readonly { laborDays?: number; actualDays?: number | null }[]): number | null {
  let quoted = 0;
  let actual = 0;
  for (const job of jobs) {
    if (typeof job.laborDays !== "number" || job.laborDays <= 0) continue;
    if (typeof job.actualDays !== "number" || job.actualDays <= 0) continue;
    quoted += job.laborDays;
    actual += job.actualDays;
  }
  if (quoted <= 0) return null;
  return clampPace(actual / quoted);
}

/** A kind of work starts pricing from its own finished jobs once there are this many. */
export const PACE_AFTER_JOBS = 3;

export type VisitShape = Pick<QuoteInput, "service" | "spaceIds" | "rooms" | "condition" | "donate" | "colorOrder" | "organizers">;

export type PacedJob = { visit?: VisitShape; actualDays?: number | null };

/** How one kind of work has run: actual days over the days the tables first gave. */
export type KindPace = { kind: string; name: string; jobs: number; factor: number };

const CONDITION_WORD: Record<ConditionId, string> = {
  "kept-up": "neat",
  typical: "typical",
  "no-system": "messy",
  packed: "stuffed",
};

const SPACE_WORDS: Record<SpaceId, [one: string, many: string]> = {
  pantry: ["pantry", "pantries"],
  closet: ["closet", "closets"],
  "kids-closet": ["kids' closet", "kids' closets"],
  playroom: ["playroom", "playrooms"],
  kitchen: ["kitchen", "kitchens"],
  garage: ["garage", "garages"],
  mudroom: ["mudroom", "mudrooms"],
  office: ["office", "offices"],
  other: ["other room", "other rooms"],
  "drop-zone": ["drop zone", "drop zones"],
  laundry: ["laundry room", "laundry rooms"],
  linen: ["linen closet", "linen closets"],
  bedroom: ["bedroom", "bedrooms"],
  lunch: ["lunch station", "lunch stations"],
};

const SERVICE_WORDS: Record<ServiceId, string> = {
  reset: "resets",
  "weekday-fix": "weekday fixes",
  "whole-home": "whole homes",
  "move-in": "move-ins",
  dorm: "dorm rooms",
  "tune-up": "tune-ups",
  virtual: "video sessions",
  diy: "written plans",
};

/** The space and how full it was. A reset of a pantry and a closet is its own kind. */
export function paceKind(visit: VisitShape): { kind: string; name: string } | null {
  if (!isServiceId(visit.service) || !isConditionId(visit.condition)) return null;
  const how = CONDITION_WORD[visit.condition];
  const picked = Array.isArray(visit.spaceIds) ? new Set<string>(visit.spaceIds) : new Set<string>();
  const ordered = SPACES.filter((space) => picked.has(space.id)).map((space) => space.id);
  if (visit.service === "reset") {
    if (ordered.length === 0) return null;
    const name =
      ordered.length === 1 ? SPACE_WORDS[ordered[0]][1] : `${listWords(ordered.map((id) => SPACE_WORDS[id][0]))} resets`;
    return { kind: `reset|${ordered.join("+")}|${visit.condition}`, name: `${how} ${name}` };
  }
  if (visit.service === "tune-up") {
    const first = pickedSpaces(Array.isArray(visit.spaceIds) ? visit.spaceIds : [])[0];
    if (first) return { kind: `tune-up|${first.id}|${visit.condition}`, name: `${how} ${SPACE_WORDS[first.id][0]} tune-ups` };
  }
  return { kind: `${visit.service}|${visit.condition}`, name: `${how} ${SERVICE_WORDS[visit.service]}` };
}

/** The days the tables give, with the edit, before any pace, minimum, or rounding. */
export function firstGuessDays(visit: VisitShape): number | null {
  if (!isServiceId(visit.service)) return null;
  const condition = CONDITIONS.find((item) => item.id === visit.condition);
  if (!condition) return null;
  const base = baseDays(visit);
  if ("error" in base) return null;
  let days = base.days * conditionFactor(visit.service, condition) + (visit.donate === true ? editDays(base.days, condition.id) : 0);
  if (visit.organizers && visit.organizers > 1) days *= Math.min(8, Math.round(visit.organizers));
  if (visit.colorOrder === true) days += COLOR_ORDER_DAYS;
  return days;
}

/** Every kind of work with a finished job, including kinds still short of `PACE_AFTER_JOBS`. */
export function paceByKind(jobs: readonly PacedJob[]): Map<string, KindPace> {
  const sums = new Map<string, { name: string; jobs: number; actual: number; guess: number }>();
  for (const job of jobs) {
    if (!job.visit || typeof job.actualDays !== "number" || !(job.actualDays > 0)) continue;
    const kind = paceKind(job.visit);
    const guess = firstGuessDays(job.visit);
    if (!kind || guess === null || !(guess > 0)) continue;
    const sum = sums.get(kind.kind) ?? { name: kind.name, jobs: 0, actual: 0, guess: 0 };
    sum.jobs += 1;
    sum.actual += job.actualDays;
    sum.guess += guess;
    sums.set(kind.kind, sum);
  }
  const paces = new Map<string, KindPace>();
  for (const [kind, sum] of sums) {
    paces.set(kind, { kind, name: sum.name, jobs: sum.jobs, factor: clampPace(sum.actual / sum.guess) });
  }
  return paces;
}

/** The pace for this visit's kind of work, or null until enough of that kind are finished. */
export function paceFor(visit: VisitShape, jobs: readonly PacedJob[]): KindPace | null {
  const kind = paceKind(visit);
  if (!kind) return null;
  const pace = paceByKind(jobs).get(kind.kind);
  return pace && pace.jobs >= PACE_AFTER_JOBS ? pace : null;
}

export function paceSentence(pace: KindPace): string {
  const run = pace.factor === 1 ? "you run right on your first guess" : `you run ${trimNumber(pace.factor)}× your first guess`;
  return `From ${pace.jobs} finished ${pace.name}, ${run}.`;
}

/** The prefill for "How long did it take?": the booked hours for a one-day visit, otherwise the quoted days. */
export function bookedDays(
  job: { laborDays?: number; startsAt?: string | null; endsAt?: string | null },
  hoursPerDay = DEFAULT_HOURS_PER_DAY,
): number {
  const quoted = typeof job.laborDays === "number" && job.laborDays > 0 ? Math.min(20, quarterUp(job.laborDays)) : 1;
  const hours = clockHours(job.startsAt, job.endsAt);
  if (quoted > 1 || hours === null || !(hoursPerDay > 0)) return quoted;
  return Math.min(20, Math.max(0.25, Math.round((hours / hoursPerDay) * 4) / 4));
}

function clockHours(start?: string | null, end?: string | null): number | null {
  const from = clockMinutes(start);
  const to = clockMinutes(end);
  if (from === null || to === null || to <= from) return null;
  return (to - from) / 60;
}

function clockMinutes(value?: string | null): number | null {
  const match = typeof value === "string" ? value.match(/^(\d{1,2}):(\d{2})$/) : null;
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function listWords(words: string[]): string {
  if (words.length <= 2) return words.join(" and ");
  return `${words.slice(0, -1).join(", ")}, and ${words[words.length - 1]}`;
}

function quarterUp(days: number): number {
  return Math.ceil(days * 4 - 1e-9) / 4;
}

function roundUp(cents: number, step: number): number {
  return Math.ceil(cents / step - 1e-9) * step;
}

export function formatMoney(cents: number): string {
  if (!Number.isFinite(cents)) return "$0";
  const rounded = Math.round(cents);
  if (!Number.isSafeInteger(rounded)) return "$0";
  const sign = rounded < 0 ? "-" : "";
  const absolute = Math.abs(rounded);
  const dollars = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const body = dollars.toLocaleString("en-US");
  if (remainder === 0) return `${sign}$${body}`;
  return `${sign}$${body}.${String(remainder).padStart(2, "0")}`;
}

export type DollarRead = { ok: true; cents: number } | { ok: false; error: string };

/** A dollar field. A negative is an error, and a bad keystroke is not stored as NaN. */
export function readDollars(
  raw: string,
  bounds: { minCents?: number; maxCents?: number; low?: string; high?: string } = {},
): DollarRead {
  const min = bounds.minCents ?? 0;
  const max = bounds.maxCents ?? Number.MAX_SAFE_INTEGER;
  const trimmed = raw.replace(/[$,\s]/g, "");
  if (trimmed === "") {
    if (min > 0) return { ok: false, error: bounds.low ?? "Enter a dollar amount." };
    return { ok: true, cents: 0 };
  }
  if (trimmed.startsWith("-")) return { ok: false, error: bounds.low ?? "Use 0 or more." };
  if (!/^\d*\.?\d*$/.test(trimmed) || !/\d/.test(trimmed)) return { ok: false, error: "Enter a dollar amount." };
  const cents = Math.round(Number(trimmed) * 100);
  if (!Number.isSafeInteger(cents)) return { ok: false, error: bounds.high ?? "That amount is too large." };
  if (cents < min) return { ok: false, error: bounds.low ?? "Use 0 or more." };
  if (cents > max) return { ok: false, error: bounds.high ?? "That amount is too large." };
  return { ok: true, cents };
}

const QUARTERS = ["", "¼", "½", "¾"];

/** Quarter days, always as fractions: "¾ day", "1 day", "1¾ days". */
export function formatDays(days: number): string {
  const quarters = Math.max(0, Math.round(days * 4));
  const whole = Math.floor(quarters / 4);
  const number = `${whole > 0 ? whole : ""}${QUARTERS[quarters % 4]}` || "0";
  return quarters <= 4 ? `${number} day` : `${number} days`;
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
  const materials: MaterialLine[] = [];
  const rawLines = Array.isArray(body.materials) ? body.materials : Array.isArray(body.bins) ? body.bins : [];
  for (const line of rawLines) {
    if (!line || typeof line !== "object") continue;
    const item = line as Record<string, unknown>;
    const label = typeof item.label === "string" ? item.label.trim().slice(0, 80) : "";
    const qty = Number(item.qty);
    const unitCostCents = Number(item.unitCostCents);
    const id = typeof item.id === "string" && item.id.trim() !== "" ? item.id.trim().slice(0, 40) : "custom";
    if (label === "" || qty === 0) continue;
    materials.push({ id, label, qty, unitCostCents });
  }
  const parsed: QuoteInput = {
    service: body.service,
    spaceIds,
    rooms: Number.isFinite(rooms) ? Math.round(rooms) : 0,
    condition: body.condition as ConditionId,
    materials,
    ownedCreditCents: Number(body.ownedCreditCents ?? 0) || 0,
    town: typeof body.town === "string" ? body.town.trim().slice(0, 80) : "",
  };
  if (body.donate === true) parsed.donate = true;
  if (body.colorOrder === true) parsed.colorOrder = true;
  const organizers = Number(body.organizers);
  if (Number.isInteger(organizers) && organizers > 1 && organizers <= 8) parsed.organizers = organizers;
  return parsed;
}

export function serviceName(id: string): string {
  return SERVICES.find((service) => service.id === id)?.name ?? id;
}
