// Turns a walkthrough note into quote fields.
// The words are the ones Neatly Nash already uses. A connected model can read a messier note,
// and whatever it returns still has to pass these same checks.

import {
  CONDITIONS,
  MATERIALS,
  SERVICES,
  SPACES,
  defaultSpaces,
  materialUnitCost,
  type ConditionId,
  type MaterialId,
  type MaterialLine,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "./pricing";
import { TASKS, type TaskId } from "./scope";

export type NoteFill = {
  clientName?: string;
  town?: string;
  phone?: string;
  email?: string;
  service?: ServiceId;
  spaceIds?: SpaceId[];
  rooms?: number;
  condition?: ConditionId;
  scheduledOn?: string;
  ownedCreditCents?: number;
  skipMaterials?: boolean;
  materialQty?: Partial<Record<MaterialId, number>>;
  /** The work a reading suggests. A suggestion only; her task taps win. */
  tasks?: TaskId[];
  understood: string;
};

const SERVICE_PHRASES: readonly [ServiceId, readonly string[]][] = [
  ["weekday-fix", ["weekday fix", "weekday-fix", "school morning"]],
  ["whole-home", ["whole home", "whole-home", "entire house", "every room"]],
  ["move-in", ["move-in", "move in", "unpack"]],
  ["dorm", ["dorm"]],
  ["tune-up", ["tune-up", "tune up"]],
  ["virtual", ["video session", "virtual", "zoom"]],
  ["diy", ["written plan", "diy plan", "plan by email"]],
  ["reset", ["reset"]],
];

const SPACE_PHRASES: readonly [SpaceId, readonly string[]][] = [
  ["kids-closet", ["kids' closet", "kid's closet", "kids closet"]],
  ["linen", ["linen closet", "linens", "linen"]],
  ["drop-zone", ["drop zone", "drop-zone"]],
  ["lunch", ["lunch station", "lunch"]],
  ["kitchen", ["kitchen"]],
  ["playroom", ["playroom", "play room"]],
  ["mudroom", ["mudroom", "mud room"]],
  ["garage", ["garage"]],
  ["office", ["office"]],
  ["laundry", ["laundry"]],
  ["bedroom", ["bedroom"]],
  ["closet", ["closet"]],
  ["pantry", ["pantry"]],
];

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const MATERIAL_PHRASES: readonly [MaterialId, readonly string[]][] = [
  ["bin-small", ["small open bins", "small open bin", "small bins", "small bin"]],
  ["bin-medium", ["medium open bins", "medium open bin", "medium bins", "medium bin"]],
  ["bin-large", ["large open bins", "large open bin", "large bins", "large bin"]],
  ["basket", ["baskets", "basket"]],
  ["hangers", ["slim hangers", "hangers", "hanger"]],
  ["hooks", ["hooks", "hook"]],
  ["dividers", ["drawer dividers", "dividers", "divider"]],
  ["liner", ["shelf liner", "liner"]],
  ["labels", ["labels", "label"]],
];

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

export function readNote(note: string, towns: readonly string[]): NoteFill {
  const text = note.replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  const service = findService(lower);
  const mentioned = findSpaces(lower);
  const condition = findCondition(lower);
  const rooms = findRooms(lower);
  const town = findTown(lower, towns);
  const clientName = findClient(text, town);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = findPhone(text);
  const scheduledOn = findDate(lower);
  const ownedCreditCents = findCredit(lower);
  const skipMaterials = /\b(no materials|no bins|nothing to buy|use what (they|she|he|you)( already)? (have|own))\b/.test(lower);
  const materialQty = findQuantities(lower);
  const spaceIds = spacesFor(service, mentioned);

  const fill: NoteFill = { understood: "" };
  if (clientName) fill.clientName = clientName;
  if (town) fill.town = town;
  if (phone) fill.phone = phone;
  if (email) fill.email = email;
  if (service) fill.service = service;
  else if (spaceIds && spaceIds.length > 0) fill.service = "reset";
  if (spaceIds && spaceIds.length > 0 && fill.service !== "whole-home" && fill.service !== "move-in" && fill.service !== "dorm") {
    fill.spaceIds = spaceIds;
  }
  if (rooms) fill.rooms = rooms;
  if (condition) fill.condition = condition;
  if (scheduledOn) fill.scheduledOn = scheduledOn;
  if (ownedCreditCents) fill.ownedCreditCents = ownedCreditCents;
  if (skipMaterials) fill.skipMaterials = true;
  if (Object.keys(materialQty).length > 0) fill.materialQty = materialQty;
  fill.understood = describe(fill, mentioned);
  return fill;
}

export function sanitizeModelFill(value: unknown): NoteFill {
  const fill: NoteFill = { understood: "" };
  if (!value || typeof value !== "object") return fill;
  const body = value as Record<string, unknown>;
  const clientName = clean(body.clientName, 80);
  if (clientName && !isReserved(clientName)) fill.clientName = clientName;
  const town = clean(body.town, 80);
  if (town) fill.town = town;
  const phone = clean(body.phone, 40);
  if (phone && findPhone(phone)) fill.phone = findPhone(phone);
  const email = clean(body.email, 80);
  if (email && email.includes("@")) fill.email = email;
  if (typeof body.service === "string" && SERVICES.some((service) => service.id === body.service)) {
    fill.service = body.service as ServiceId;
  }
  if (Array.isArray(body.spaceIds)) {
    const ids = body.spaceIds.filter((id): id is SpaceId => SPACES.some((space) => space.id === id));
    const service = fill.service;
    if (service === "tune-up") {
      if (ids[0]) fill.spaceIds = [ids[0]];
    } else if (service !== "whole-home" && service !== "move-in" && service !== "dorm") {
      // An empty list is the model saying it isn't sure of the room. That waits for her tap.
      if (ids.length > 0 || body.spaceIds.length === 0) fill.spaceIds = ids;
    }
  }
  const rooms = Number(body.rooms);
  if (Number.isInteger(rooms) && rooms >= 1 && rooms <= 20) fill.rooms = rooms;
  if (typeof body.condition === "string" && CONDITIONS.some((item) => item.id === body.condition)) {
    fill.condition = body.condition as ConditionId;
  }
  if (typeof body.scheduledOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.scheduledOn)) fill.scheduledOn = body.scheduledOn;
  const credit = Number(body.ownedCreditCents);
  if (Number.isInteger(credit) && credit > 0 && credit <= 500000) fill.ownedCreditCents = credit;
  if (body.skipMaterials === true) fill.skipMaterials = true;
  if (body.materialQty && typeof body.materialQty === "object" && !Array.isArray(body.materialQty)) {
    const qty: Partial<Record<MaterialId, number>> = {};
    for (const item of MATERIALS) {
      const count = Number((body.materialQty as Record<string, unknown>)[item.id]);
      if (Number.isInteger(count) && count >= 0 && count <= 99) qty[item.id] = count;
    }
    if (Object.keys(qty).length > 0) fill.materialQty = qty;
  }
  if (Array.isArray(body.tasks)) {
    const named = new Set(body.tasks);
    const tasks = TASKS.map((task) => task.id).filter((id) => named.has(id));
    if (tasks.length > 0) fill.tasks = tasks;
  }
  const understood = clean(body.understood, 240);
  fill.understood = understood || describe(fill, fill.spaceIds ?? []);
  return fill;
}

/** Model fields win when they passed the checks. The note fills anything the model left out. */
export function mergeNote(local: NoteFill, model: NoteFill): NoteFill {
  const merged: NoteFill = { ...local };
  if (model.clientName) merged.clientName = model.clientName;
  if (model.town) merged.town = model.town;
  if (model.phone) merged.phone = model.phone;
  if (model.email) merged.email = model.email;
  if (model.service) merged.service = model.service;
  if (model.spaceIds && model.spaceIds.length > 0) merged.spaceIds = model.spaceIds;
  else if (model.spaceIds && !local.spaceIds?.length) merged.spaceIds = [];
  if (model.rooms) merged.rooms = model.rooms;
  if (model.condition) merged.condition = model.condition;
  if (model.scheduledOn) merged.scheduledOn = model.scheduledOn;
  if (model.ownedCreditCents) merged.ownedCreditCents = model.ownedCreditCents;
  if (model.skipMaterials) merged.skipMaterials = true;
  if (model.materialQty) merged.materialQty = model.materialQty;
  if (model.tasks) merged.tasks = model.tasks;
  const modelHasFacts = Boolean(model.service || model.spaceIds?.length || model.clientName || model.town);
  merged.understood = modelHasFacts && model.understood ? model.understood : local.understood;
  return merged;
}

export function applyMaterialAdjust(
  lines: MaterialLine[],
  adjust: { skip?: boolean; qty?: Partial<Record<MaterialId, number>> },
  settings: Settings,
): MaterialLine[] {
  if (adjust.skip) return [];
  if (!adjust.qty) return lines;
  const next = lines.map((line) => {
    const qty = adjust.qty?.[line.id as MaterialId];
    return qty === undefined ? line : { ...line, qty };
  });
  for (const item of MATERIALS) {
    const qty = adjust.qty[item.id];
    if (!qty || next.some((line) => line.id === item.id)) continue;
    next.push({ id: item.id, label: item.name, qty, unitCostCents: materialUnitCost(settings, item.id) });
  }
  return next.filter((line) => line.qty > 0);
}

function findService(lower: string): ServiceId | undefined {
  for (const [id, phrases] of SERVICE_PHRASES) {
    if (phrases.some((phrase) => lower.includes(phrase))) return id;
  }
  return undefined;
}

function findSpaces(lower: string): SpaceId[] {
  const hits: { start: number; end: number; id: SpaceId }[] = [];
  for (const [id, phrases] of SPACE_PHRASES) {
    for (const phrase of phrases) {
      let from = 0;
      let index = lower.indexOf(phrase, from);
      while (index !== -1) {
        hits.push({ start: index, end: index + phrase.length, id });
        from = index + phrase.length;
        index = lower.indexOf(phrase, from);
      }
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const taken: { start: number; end: number }[] = [];
  const ids: SpaceId[] = [];
  for (const hit of hits) {
    if (taken.some((span) => hit.start < span.end && hit.end > span.start)) continue;
    taken.push(hit);
    if (!ids.includes(hit.id)) ids.push(hit.id);
  }
  return ids;
}

function spacesFor(service: ServiceId | undefined, mentioned: SpaceId[]): SpaceId[] | undefined {
  if (service === "weekday-fix") {
    const base = defaultSpaces("weekday-fix");
    return [...base, ...mentioned.filter((id) => !base.includes(id))];
  }
  if (service === "tune-up") return [mentioned[0] ?? "pantry"];
  if (service === "reset" || service === undefined) return mentioned.length > 0 ? mentioned : service === "reset" ? ["pantry"] : undefined;
  if (service === "whole-home" || service === "move-in" || service === "dorm") return undefined;
  if (mentioned.length === 0) return undefined;
  return [mentioned[0]];
}

function findCondition(lower: string): ConditionId | undefined {
  if (/\b(packed|overflowing|buried|stuffed)\b/.test(lower)) return "packed";
  if (/\b(no system|nothing has a home|never been organized|messy)\b/.test(lower)) return "no-system";
  if (/\b(kept up|pretty neat|drifted)\b/.test(lower)) return "kept-up";
  if (/\b(typical|a normal amount|normal)\b/.test(lower)) return "typical";
  return undefined;
}

function findRooms(lower: string): number | undefined {
  const match = lower.match(/\b(\d+)\s+rooms?\b/);
  if (!match) return undefined;
  const rooms = Number(match[1]);
  if (rooms < 1 || rooms > 20) return undefined;
  return rooms;
}

function findTown(lower: string, towns: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestLength = 0;
  for (const town of towns) {
    const needle = norm(town);
    if (needle.length < 3) continue;
    if (norm(lower).includes(needle) && needle.length > bestLength) {
      best = town;
      bestLength = needle.length;
    }
  }
  return best;
}

export function findSource(note: string): "text" | "instagram" | "facebook" | "google" | "friend" | "" {
  const lower = note.toLowerCase();
  if (/\b(instagram|insta)\b/.test(lower)) return "instagram";
  if (/\bfacebook\b/.test(lower)) return "facebook";
  if (/\bgoogle\b/.test(lower)) return "google";
  if (/\b(a friend|my friend|referred|referral)\b/.test(lower)) return "friend";
  if (/\b(texted|by text|a text)\b/.test(lower)) return "text";
  return "";
}

function findClient(text: string, town: string | undefined): string | undefined {
  const named = text.match(/\bfor ([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2})\b/);
  if (named && !isReserved(named[1])) return named[1];
  if (town) {
    const before = text.match(new RegExp(`\\b([A-Z][a-z]+(?:\\s[A-Z][a-z]+){0,2})\\s+in\\s+${escapeRegExp(town)}\\b`));
    if (before && !isReserved(before[1])) return before[1];
  }
  const from = text.match(/^([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2})\s+from\s+(?:instagram|facebook|google|insta|a friend)\b/i);
  if (from && !isReserved(from[1])) return from[1];
  const opening = text.match(/^([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2})\b/);
  if (opening && findPhone(text) && !isReserved(opening[1])) return opening[1];
  return undefined;
}

function findPhone(text: string): string | undefined {
  const match = text.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]\d{4}/);
  if (match) return match[0];
  const bare = text.match(/(?<!\d)(\d{10})(?!\d)/);
  if (!bare?.[1]) return undefined;
  const digits = bare[1];
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function findDate(lower: string): string | undefined {
  const iso = lower.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  for (let month = 0; month < MONTHS.length; month += 1) {
    const name = MONTHS[month];
    const short = name.slice(0, 3);
    const match = lower.match(new RegExp(`\\b(?:${name}|${short})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
    if (!match) continue;
    const day = Number(match[1]);
    if (day < 1 || day > 31) continue;
    const year = lower.match(new RegExp(`\\b(?:${name}|${short})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,)?\\s+(20\\d{2})\\b`));
    const y = year ? year[1] : String(new Date().getFullYear());
    return `${y}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return undefined;
}

function findCredit(lower: string): number | undefined {
  const match = lower.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  if (!match) return undefined;
  const around = lower.slice(Math.max(0, (match.index ?? 0) - 40), (match.index ?? 0) + match[0].length + 40);
  if (!/\b(own|owned|already|credit)\b/.test(around)) return undefined;
  return Math.round(Number(match[1]) * 100);
}

function findQuantities(lower: string): Partial<Record<MaterialId, number>> {
  const qty: Partial<Record<MaterialId, number>> = {};
  for (const [id, phrases] of MATERIAL_PHRASES) {
    for (const phrase of phrases) {
      const match = lower.match(new RegExp(`\\b(\\d+|${Object.keys(NUMBER_WORDS).join("|")})\\s+${escapeRegExp(phrase)}\\b`));
      if (!match) continue;
      const count = NUMBER_WORDS[match[1]] ?? Number(match[1]);
      if (count >= 0 && count <= 99) qty[id] = count;
      break;
    }
  }
  return qty;
}

function describe(fill: NoteFill, mentioned: readonly SpaceId[]): string {
  if (!fill.service && !fill.spaceIds?.length && !fill.clientName && !fill.town) {
    return "I couldn't tell the space from that note. Name the room, or pick it below.";
  }
  const service = SERVICES.find((item) => item.id === fill.service);
  const spaces = (fill.spaceIds ?? []).map((id) => SPACES.find((space) => space.id === id)?.name).filter(Boolean);
  const bits: string[] = [];
  if (fill.condition) bits.push(CONDITIONS.find((item) => item.id === fill.condition)?.name.toLowerCase() ?? "");
  if (spaces.length > 0) bits.push(spaces.join(" and "));
  else if (service) bits.push(service.name);
  let line = bits.filter(Boolean).join(" ");
  if (service && spaces.length > 0) line = `${service.name}, ${line}`;
  if (fill.rooms && (fill.service === "whole-home" || fill.service === "move-in")) line = `${service?.name ?? "The job"}, ${fill.rooms} rooms`;
  if (fill.town) line = `${line} in ${fill.town}`;
  if (fill.clientName) line = `${line} for ${fill.clientName}`;
  if (fill.skipMaterials) line += ". No materials";
  else if (fill.ownedCreditCents) line += `. ${dollars(fill.ownedCreditCents)} credit for what they already own`;
  if (!line) return "I read the note. Check the quote before you save it.";
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}

function dollars(cents: number): string {
  const amount = cents / 100;
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/\./g, " ")
    .replace(/\bmt\b/g, "mount")
    .replace(/\s+/g, " ")
    .trim();
}

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function isReserved(name: string): boolean {
  const lower = name.toLowerCase();
  if (SPACES.some((space) => space.name.toLowerCase() === lower)) return true;
  if (SERVICES.some((service) => service.name.toLowerCase() === lower)) return true;
  return ["pantry", "closet", "packed", "typical", "reset"].includes(lower);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
