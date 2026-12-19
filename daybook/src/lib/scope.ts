// The suggested scope on the estimate: the room, how full it is, and the work.
// It writes into the draft once. Her taps win after that, and priceQuote is still the only price.

import {
  DEFAULT_HOURS_PER_DAY,
  DONATE_DAYS,
  MATERIALS,
  SPACES,
  formatDays,
  formatMoney,
  materialUnitCost,
  suggestMaterials,
  type ConditionId,
  type MaterialLine,
  type Quote,
  type QuoteInput,
  type Settings,
  type SpaceId,
} from "./pricing";
import type { NoteFill } from "./note";
import { timeLine } from "./money";

/** In the order the work happens: edit, sort, contain, label, then the tune-up that maintains it. Hang and Unpack are extras. */
export const TASKS = [
  { id: "donate", name: "Edit" },
  { id: "sort", name: "Sort" },
  { id: "contain", name: "Contain" },
  { id: "label", name: "Label" },
  { id: "tune-up", name: "Tune-up" },
  { id: "hang", name: "Hang" },
  { id: "unpack", name: "Unpack" },
] as const;

export type TaskId = (typeof TASKS)[number]["id"];

/** Tasks she turns on and off herself. Sort, Hang, Unpack, and Tune-up follow the service and the rooms. */
export type KeptTask = "contain" | "label" | "donate";

/** The edit starts on: every job begins by deciding what goes. She can turn it off. */
export const STARTING_TASKS: readonly KeptTask[] = ["donate", "contain", "label"];
const KEPT_ORDER: readonly KeptTask[] = ["donate", "contain", "label"];

/** A day is 8 hours until she sets her own. */
export const HOURS_PER_DAY = DEFAULT_HOURS_PER_DAY;

export type ScopeDraft = Pick<QuoteInput, "service" | "spaceIds" | "rooms" | "condition" | "materials"> & {
  tasks?: KeptTask[];
};

/** What she has tapped on this estimate. A reading never changes these. */
export type Touched = ReadonlySet<"rooms" | "condition" | TaskId>;

const CONTAINERS = new Set<string>(["bin-small", "bin-medium", "bin-large", "basket", "dividers", "hooks", "liner"]);
const HANGING = new Set<SpaceId>(["closet", "kids-closet"]);
const ROOMS_ONLY = new Set<string>(["whole-home", "move-in", "dorm", "virtual", "diy"]);

export function scopeFromSight(seen: { condition: ConditionId; spaceId: SpaceId | null }): {
  condition: ConditionId;
  spaceId: SpaceId | null;
  offer: TaskId[];
} {
  const full = seen.condition === "packed" || seen.condition === "no-system";
  return { condition: seen.condition, spaceId: seen.spaceId, offer: full ? ["donate"] : [] };
}

/** An unsure photo still sets the fullness. It clears the room so the price waits for her tap. */
export function sightFill(seen: { condition: ConditionId; spaceId: SpaceId | null; understood: string }): NoteFill {
  return {
    condition: seen.condition,
    service: "reset",
    spaceIds: seen.spaceId ? [seen.spaceId] : [],
    understood: seen.understood,
  };
}

/** Drops what a reading would change that she already set herself. */
export function keepHerTaps(fill: NoteFill, touched: Touched): NoteFill {
  const kept: NoteFill = { ...fill };
  if (touched.has("rooms")) {
    delete kept.service;
    delete kept.spaceIds;
    delete kept.rooms;
  }
  if (touched.has("condition")) delete kept.condition;
  return kept;
}

/** The tasks a reading starts with, plus any she named, minus any she already tapped. */
export function startTasks(current: KeptTask[] | undefined, named: readonly KeptTask[], touched: Touched): KeptTask[] {
  const next = new Set<KeptTask>(current ?? STARTING_TASKS);
  for (const id of named) if (!touched.has(id)) next.add(id);
  return KEPT_ORDER.filter((id) => next.has(id));
}

/** Task words in what she typed or said. "They're donating a lot" keeps the edit on. */
export function tasksFromNote(note: string): KeptTask[] {
  const lower = note.toLowerCase();
  const named: KeptTask[] = [];
  if (/\b(contain|containers?|bins)\b/.test(lower)) named.push("contain");
  if (/\b(label|labels|labeling|labelling)\b/.test(lower)) named.push("label");
  if (/\b(donat\w*|giveaway|give away)\b/.test(lower)) named.push("donate");
  return named;
}

/**
 * Tasks a connected model suggested. Contain and Label start on like words in her note.
 * The edit is already on, so a suggestion of it only shows as an offer.
 */
export function tasksFromModel(tasks: readonly TaskId[] | undefined): { named: KeptTask[]; offer: TaskId[] } {
  const list = tasks ?? [];
  return {
    named: KEPT_ORDER.filter((id) => id !== "donate" && list.includes(id)),
    offer: list.includes("donate") ? ["donate"] : [],
  };
}

export function tasksOn(draft: ScopeDraft): TaskId[] {
  const on = new Set<TaskId>();
  if (draft.service === "move-in") on.add("unpack");
  else if (draft.service === "tune-up") on.add("tune-up");
  else if (draft.service !== "virtual" && draft.service !== "diy") on.add("sort");
  if (!ROOMS_ONLY.has(draft.service) && draft.spaceIds.some((id) => HANGING.has(id))) on.add("hang");
  for (const id of draft.tasks ?? []) on.add(id);
  return TASKS.map((task) => task.id).filter((id) => on.has(id));
}

/** One tap on a task chip. Service and room tasks edit the draft. Contain and Label edit the list. */
export function toggleTask<T extends ScopeDraft>(draft: T, id: TaskId, settings: Settings): T {
  return { ...draft, ...taskPatch(draft, id, settings) };
}

function taskPatch(draft: ScopeDraft, id: TaskId, settings: Settings): Partial<ScopeDraft> {
  const tasks = draft.tasks ?? [...STARTING_TASKS];
  const on = tasksOn(draft).includes(id);
  const resetSpaces = ROOMS_ONLY.has(draft.service) ? [] : draft.spaceIds;

  if (id === "contain" || id === "label" || id === "donate") {
    const nextTasks = KEPT_ORDER.filter((task) => (task === id ? !on : tasks.includes(task)));
    if (id === "donate") return { tasks: nextTasks };
    const base = suggestMaterials(draft, settings);
    return { tasks: nextTasks, materials: toggleLines(draft.materials, id, !on, base, settings) };
  }
  if (id === "sort") return on ? { tasks } : { tasks, service: "reset", spaceIds: resetSpaces };
  if (id === "unpack") {
    if (on) return { tasks, service: "reset", spaceIds: [] };
    return { tasks, service: "move-in", spaceIds: [], rooms: draft.rooms >= 1 ? draft.rooms : 6 };
  }
  if (id === "tune-up") {
    if (on) return { tasks, service: "reset" };
    return { tasks, service: "tune-up", spaceIds: resetSpaces.slice(0, 1) };
  }
  if (on) return { tasks, spaceIds: draft.spaceIds.filter((space) => !HANGING.has(space)) };
  if (draft.service === "tune-up") return { tasks, spaceIds: ["closet"] };
  const service = draft.service === "weekday-fix" ? "weekday-fix" : "reset";
  return { tasks, service, spaceIds: [...resetSpaces.filter((space) => space !== "closet"), "closet"] };
}

/** The list the spaces suggest, with Contain and Label applied. No tasks yet means no change. */
export function taskMaterials(lines: MaterialLine[], tasks: readonly KeptTask[] | undefined, settings: Settings): MaterialLine[] {
  if (!tasks) return lines;
  let next = tasks.includes("contain") ? lines : lines.filter((line) => !CONTAINERS.has(line.id));
  next = next.filter((line) => line.id !== "labels");
  if (tasks.includes("label")) next = [...next, labelsLine(lines, settings)];
  return next;
}

function toggleLines(
  lines: MaterialLine[],
  id: "contain" | "label",
  turnOn: boolean,
  base: MaterialLine[],
  settings: Settings,
): MaterialLine[] {
  if (id === "label") {
    const without = lines.filter((line) => line.id !== "labels");
    return turnOn ? [...without, labelsLine(base, settings)] : without;
  }
  if (!turnOn) return lines.filter((line) => !CONTAINERS.has(line.id));
  const missing = base.filter((line) => CONTAINERS.has(line.id) && !lines.some((have) => have.id === line.id));
  return [...lines, ...missing];
}

function labelsLine(lines: MaterialLine[], settings: Settings): MaterialLine {
  const found = lines.find((line) => line.id === "labels");
  if (found) return { ...found, qty: 1 };
  const item = MATERIALS.find((material) => material.id === "labels");
  return { id: "labels", label: item?.name ?? "Labels", qty: 1, unitCostCents: materialUnitCost(settings, "labels") };
}

const FULLNESS: Record<ConditionId, string> = {
  "kept-up": "Pretty neat, so the day runs short.",
  typical: "A normal amount.",
  "no-system": "Messy, so the day runs a little long.",
  packed: "Stuffed, so the day runs long.",
};

/** The line under the price for this kind of visit. A one-space reset can say so. A whole house does not. */
export function serviceLine(draft: Pick<ScopeDraft, "service" | "spaceIds">): string {
  const count = new Set(draft.spaceIds).size;
  if (draft.service === "reset") {
    return count <= 1 ? "The Reset is one space put back in order." : "The Reset puts these spaces back in order.";
  }
  if (draft.service === "whole-home") return "The whole house, room by room.";
  if (draft.service === "move-in") return "Moving in, room by room.";
  if (draft.service === "weekday-fix") return "Before school.";
  if (draft.service === "dorm") return "Closet, desk, and storage.";
  if (draft.service === "tune-up") return count <= 1 ? "A short visit for one space." : "A short visit for these spaces.";
  if (draft.service === "virtual") return "A video call.";
  if (draft.service === "diy") return "A written plan.";
  return "";
}

/** "Pantry. Stuffed, so the day runs long. Sort, contain, and label." */
export function scopeSentence(draft: ScopeDraft): string {
  const room = roomPhrase(draft);
  const tasks = tasksOn(draft).map((id) => TASKS.find((task) => task.id === id)?.name.toLowerCase() ?? id);
  const work = capitalize(listOf(tasks));
  const fullness = draft.service === "dorm" ? "" : ` ${FULLNESS[draft.condition]}`;
  if (!room) return `Not sure which room. Tap the room.${fullness}`;
  return `${room}.${fullness} ${work}.`;
}

/**
 * The sentence under the price. A photo or a note can name one room.
 * Once she adds a room, that old sentence is dropped and this one names every room.
 */
export function quoteSentence(understood: string, draft: ScopeDraft): string {
  const live = scopeSentence(draft);
  const text = understood.replace(/\s+/g, " ").trim();
  if (!text || !namesEveryRoom(text, draft)) return live;
  return text;
}

function namesEveryRoom(text: string, draft: ScopeDraft): boolean {
  if (draft.service === "virtual" || draft.service === "diy") return true;
  if (draft.service === "whole-home" || draft.service === "move-in") {
    return new RegExp(`\\b${draft.rooms}\\s+rooms?\\b`, "i").test(text);
  }
  const lower = text.toLowerCase();
  if (draft.service === "dorm") return lower.includes("dorm");
  const names = roomNames(draft);
  if (names.length === 0) return false;
  return names.every((name) => lower.includes(name));
}

function roomNames(draft: ScopeDraft): string[] {
  return [...new Set(draft.spaceIds)]
    .map((id) => SPACES.find((space) => space.id === id))
    .filter((space): space is (typeof SPACES)[number] => Boolean(space))
    .map((space) => (space.id === "kitchen" ? "kitchen" : space.name.toLowerCase()));
}

function roomPhrase(draft: ScopeDraft): string {
  if (draft.service === "whole-home") return `The whole house, ${draft.rooms} rooms`;
  if (draft.service === "move-in") return `Moving in, ${draft.rooms} rooms`;
  if (draft.service === "dorm") return "A dorm";
  const names = roomNames(draft);
  if (draft.service === "tune-up") return names.length > 0 ? `${capitalize(listOf(names))} tune-up` : "A tune-up";
  return capitalize(listOf(names));
}

type DayRate = Pick<Settings, "dayRateCents"> & { hoursPerDay?: number };

export function hourlyCents(settings: DayRate, hoursPerDay = settings.hoursPerDay ?? HOURS_PER_DAY): number {
  return Math.round(settings.dayRateCents / hoursPerDay);
}

/** She edits the hourly figure; the day rate becomes that hour times the hours in her day. */
export function dayRateFromHourly(hourly: number, hoursPerDay = HOURS_PER_DAY): number {
  return Math.round(hourly * hoursPerDay);
}

/** Two lines in her words: "Your day rate, $600" and "About 10 hours, 1¼ of your days". */
export function daysLine(quote: Pick<Quote, "laborDays" | "laborCents">, settings: DayRate): [string, string] {
  const rounded = quote.laborCents > Math.round(quote.laborDays * settings.dayRateCents) ? ", rounded up" : "";
  const time = timeLine(quote.laborDays, settings.hoursPerDay ?? HOURS_PER_DAY);
  return [`Your day rate, ${formatMoney(settings.dayRateCents)}${rounded}`, `${time.charAt(0).toUpperCase()}${time.slice(1)}`];
}

/** The edit's line from the priced quote, or why to keep it when it's off. */
export function editLine(quote: Pick<Quote, "lines"> | null, on: boolean): string {
  if (!on) {
    const least = DONATE_DAYS === 0.25 ? "a quarter day" : formatDays(DONATE_DAYS);
    return `Edit is off for this job. Add it if the client needs to decide what to keep, which adds at least ${least}.`;
  }
  return quote?.lines.find((line) => line.label === "Edit")?.detail ?? "Deciding what goes comes first.";
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function capitalize(text: string): string {
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}
