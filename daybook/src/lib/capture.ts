// A request is what a client sent before the visit: their words and their photos.
// From photos it gets a draft range from her rates, never a price. The walkthrough makes the price.

import { isQuote } from "./jobstate";
import { personKey } from "./clients";
import { applyMaterialAdjust, sanitizeModelFill, type NoteFill } from "./note";
import {
  CONDITIONS,
  SPACES,
  defaultSpaces,
  isConditionId,
  isServiceId,
  isSpaceId,
  formatDays,
  formatMoney,
  paceFor,
  priceQuote,
  suggestMaterials,
  type ConditionId,
  type PacedJob,
  type QuoteInput,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "./pricing";
import { startTasks, tasksFromModel, tasksFromNote, type KeptTask, type TaskId } from "./scope";

export const RANGE_LABEL = "From their photos. Confirm at the walkthrough.";

export type RequestKind = "text" | "photo" | "voice" | "note";
export type RequestStatus = "captured" | "tied" | "priced" | "booked" | "done" | "dropped";
export type Confidence = "matched" | "guess" | "unsure";
export type RequestSource = "text" | "photo" | "voice" | "instagram" | "facebook" | "google" | "friend" | "walk-in";

export type DraftRange = {
  service: ServiceId;
  spaceIds: SpaceId[];
  rooms: number;
  condition: ConditionId;
  lowCents: number;
  highCents: number;
  lowDays: number;
  highDays: number;
  materialsCents: number;
  travelCents: number;
  dayRateCents: number;
  room: string;
  /** Her finished jobs of this kind set the days, not only the tables. */
  paced?: true;
};

export type Request = {
  id: string;
  at: string;
  kind: RequestKind;
  body: string;
  understood: string;
  clientId: string | null;
  jobId: string | null;
  proposedClientId: string | null;
  proposedJobId: string | null;
  confidence: Confidence;
  fill: NoteFill | null;
  draft: DraftRange | null;
  /** She tapped Looks right before the range goes to the client. */
  rangeSignedAt?: string | null;
  status: RequestStatus;
  source: RequestSource;
  imageIds: string[];
};

/** A range from photos is hers to share only after she signs off. */
export function rangeShareable(request: Pick<Request, "draft" | "rangeSignedAt">): boolean {
  return Boolean(request.draft) && Boolean(request.rangeSignedAt);
}

const KINDS = new Set<RequestKind>(["text", "photo", "voice", "note"]);
const STATUSES = new Set<RequestStatus>(["captured", "tied", "priced", "booked", "done", "dropped"]);
const CONFIDENCE = new Set<Confidence>(["matched", "guess", "unsure"]);
const SOURCES = new Set<RequestSource>(["text", "photo", "voice", "instagram", "facebook", "google", "friend", "walk-in"]);
const STEPS: ConditionId[] = CONDITIONS.map((item) => item.id);
const UUID = /^[0-9a-f-]{36}$/i;
const MAX_CENTS = 10_000_000;

/** A request still waiting on her: not priced, booked, finished, or dismissed. */
export function isOpen(request: Pick<Request, "status">): boolean {
  return request.status === "captured" || request.status === "tied";
}

/**
 * The labor range for what the photos show. The low end is the fullness the read saw.
 * The high end is one step fuller, because photos hide the back of the shelf.
 * Every dollar comes from priceQuote, her settings, and the pace of her finished jobs, as the estimate does.
 */
export function draftRange(
  fill: NoteFill,
  settings: Settings,
  town = "",
  jobs: readonly PacedJob[] = [],
): DraftRange | { error: string } {
  const service = fill.service ?? "reset";
  const roomsService = service === "whole-home" || service === "move-in";
  const spaceIds =
    fill.spaceIds && fill.spaceIds.length > 0 ? [...fill.spaceIds] : service === "weekday-fix" || service === "dorm" ? defaultSpaces(service) : [];
  if (!roomsService && service !== "dorm" && service !== "virtual" && service !== "diy" && spaceIds.length === 0) {
    return { error: "I'm not sure which room this is. Tap the room." };
  }
  const rooms = fill.rooms ?? (roomsService ? 6 : 1);
  const condition = fill.condition ?? "typical";
  const [lowCondition, highCondition] = rangeSteps(condition);
  const materials = applyMaterialAdjust(
    suggestMaterials({ service, spaceIds, rooms }, settings),
    { skip: fill.skipMaterials, qty: fill.materialQty },
    settings,
  );
  const base: QuoteInput = {
    service,
    spaceIds,
    rooms,
    condition: lowCondition,
    materials,
    ownedCreditCents: fill.ownedCreditCents ?? 0,
    town: town.trim(),
  };
  let paced = false;
  const price = (input: QuoteInput) => {
    const pace = paceFor(input, jobs);
    if (pace) paced = true;
    return priceQuote(input, settings, pace);
  };
  let low = price(base);
  if (!low.ok) return { error: low.error };
  const high = price({ ...base, condition: highCondition });
  if (!high.ok) return { error: high.error };
  const lighter = STEPS[STEPS.indexOf(lowCondition) - 1];
  if (high.quote.laborCents <= low.quote.laborCents && lighter) {
    const wider = price({ ...base, condition: lighter });
    if (wider.ok) low = wider;
  }
  let highCents = high.quote.laborCents;
  let highDays = high.quote.laborDays;
  if (highCents <= low.quote.laborCents) {
    highDays = low.quote.laborDays + 0.25;
    highCents = low.quote.laborCents + roundUp(Math.round(0.25 * settings.dayRateCents), settings.roundToCents);
  }
  return {
    service,
    spaceIds,
    rooms,
    condition,
    lowCents: low.quote.laborCents,
    highCents,
    lowDays: low.quote.laborDays,
    highDays,
    materialsCents: high.quote.materialsCents,
    travelCents: high.quote.travelCents,
    dayRateCents: settings.dayRateCents,
    room: roomName(service, spaceIds, rooms),
    ...(paced ? { paced: true as const } : {}),
  };
}

/**
 * A low-to-high band for each space, from the same pricing as the estimate.
 * The low end is this fullness, the high end is one step fuller, because a room hides things.
 * Labor lines add up to the quote total. Supplies stay on the total only (shared bins are not split).
 */
export function spaceRanges(
  visit: { service: string; spaceIds: readonly string[]; rooms: number; condition: string; donate?: boolean; colorOrder?: boolean; organizers?: number },
  settings: Settings,
  jobs: readonly PacedJob[] = [],
): string[] {
  if (!isServiceId(visit.service) || !isConditionId(visit.condition)) return [];
  const service = visit.service;
  const seen = visit.condition;
  const spaceIds = visit.spaceIds.filter(isSpaceId);
  const whole = service === "whole-home" || service === "move-in" || service === "dorm";
  const slices = whole
    ? [{ name: roomName(service, spaceIds, visit.rooms).replace(/,$/, ""), spaceIds, rooms: visit.rooms }]
    : [...new Set(spaceIds)].flatMap((id) => {
        const space = SPACES.find((item) => item.id === id);
        return space ? [{ name: space.name, spaceIds: [id], rooms: 1 }] : [];
      });
  const [lowCondition, highCondition] = rangeSteps(seen);
  const lines: string[] = [];
  let laborSum = 0;
  for (const slice of slices) {
    const priceAt = (condition: ConditionId) => {
      const input: QuoteInput = {
        service,
        spaceIds: slice.spaceIds,
        rooms: slice.rooms,
        condition,
        materials: [],
        ownedCreditCents: 0,
        town: "",
        ...(visit.donate ? { donate: true } : {}),
        ...(visit.colorOrder ? { colorOrder: true } : {}),
        ...(visit.organizers && visit.organizers > 1 ? { organizers: visit.organizers } : {}),
      };
      return priceQuote(input, settings, paceFor(input, jobs));
    };
    const low = priceAt(lowCondition);
    const high = priceAt(highCondition);
    const likely = priceAt(seen);
    if (!low.ok || !high.ok || !likely.ok) continue;
    const bottom = Math.min(low.quote.laborCents, high.quote.laborCents);
    const top = Math.max(low.quote.laborCents, high.quote.laborCents);
    let spoken = likely.quote.laborCents;
    if (spoken >= top && bottom !== top) {
      spoken = Math.round((bottom + top) / 2);
      if (spoken >= top) spoken = bottom;
    }
    laborSum += spoken;
    if (bottom === top) {
      lines.push(`${capitalRange(slice.name)}: ${formatMoney(spoken)}.`);
      continue;
    }
    if (spoken === bottom) {
      lines.push(
        `${capitalRange(slice.name)}: ${formatMoney(bottom)} from what photos show, up to ${formatMoney(top)} if fuller.`,
      );
      continue;
    }
    lines.push(`${capitalRange(slice.name)}: ${formatMoney(bottom)} to ${formatMoney(top)}, most likely ${formatMoney(spoken)}.`);
  }
  if (lines.length > 1 && laborSum > 0) {
    lines.push(`Rooms add up to ${formatMoney(laborSum)} for the work.`);
  }
  const together = priceQuote(
    {
      service,
      spaceIds,
      rooms: visit.rooms,
      condition: seen,
      materials: suggestMaterials({ service, spaceIds, rooms: visit.rooms }, settings),
      ownedCreditCents: 0,
      town: "",
      ...(visit.donate ? { donate: true } : {}),
      ...(visit.colorOrder ? { colorOrder: true } : {}),
      ...(visit.organizers && visit.organizers > 1 ? { organizers: visit.organizers } : {}),
    },
    settings,
    paceFor({ service, spaceIds, rooms: visit.rooms, condition: seen }, jobs),
  );
  if (together.ok && together.quote.materialsCents > 0) {
    lines.push(`Plus about ${formatMoney(together.quote.materialsCents)} supplies for these rooms.`);
  }
  return lines;
}

function capitalRange(value: string): string {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value;
}

export function rangeLine(draft: Pick<DraftRange, "lowCents" | "highCents">): string {
  return `${formatMoney(draft.lowCents)} to ${formatMoney(draft.highCents)}`;
}

/** The organizer's numbers replace the draft. The room and the rate stay. */
export function editedRange(draft: DraftRange, lowCents: number, highCents: number): DraftRange | { error: string } {
  if (!Number.isInteger(lowCents) || !Number.isInteger(highCents) || lowCents < 0 || highCents < 0 || lowCents > MAX_CENTS || highCents > MAX_CENTS) {
    return { error: "Use a dollar amount." };
  }
  if (lowCents > highCents) return { error: "The low end has to be the smaller number." };
  return { ...draft, lowCents, highCents };
}

/** The range with supplies and travel beside it, the way every price is written: "$600 to $900 + about $90 supplies". */
export function rangePrice(draft: Pick<DraftRange, "lowCents" | "highCents" | "materialsCents" | "travelCents">): string {
  return [
    rangeLine(draft),
    ...(draft.materialsCents > 0 ? [`about ${formatMoney(draft.materialsCents)} supplies`] : []),
    ...(draft.travelCents > 0 ? [`${formatMoney(draft.travelCents)} travel`] : []),
  ].join(" + ");
}

/** The days behind the range, so the rate is obvious. Not a number a model wrote. */
export function rangeBasis(draft: DraftRange): string {
  const from = draft.paced ? "From your rates and your pace." : "From your rates.";
  return `${formatDays(draft.lowDays).replace(/ days?$/, "")} to ${formatDays(draft.highDays)} at your day rate, ${formatMoney(draft.dayRateCents)}. ${from}`;
}

/** The text she can send: a range, said as a range, firm only after she sees it. */
export function rangeText(name: string, draft: DraftRange, settings: Pick<Settings, "binMarkupBps">): string {
  const first = name.trim().split(/\s+/)[0] || "there";
  const materials =
    draft.materialsCents > 0 ? ` + about ${formatMoney(draft.materialsCents)} supplies${settings.binMarkupBps === 0 ? " at cost" : ""}` : "";
  const travel = draft.travelCents > 0 ? ` + ${formatMoney(draft.travelCents)} travel` : "";
  return `Hi ${first}, from your photos, the ${draft.room} looks like about ${rangeLine(draft)}${materials}${travel}. It's firm after I see it.`;
}

/** The scope the on-site estimate starts from. The fullness stays what the read saw. */
export function estimateFill(request: Pick<Request, "fill" | "draft">): NoteFill {
  const fill: NoteFill = { ...(request.fill ?? { understood: "" }) };
  if (request.draft) {
    fill.service = request.draft.service;
    fill.spaceIds = [...request.draft.spaceIds];
    fill.rooms = request.draft.rooms;
    fill.condition = request.draft.condition;
  }
  fill.understood = RANGE_LABEL;
  return fill;
}

/**
 * The scope card's starting work for an estimate begun from their photos. The edit, Contain and Label start on.
 * The edit is offered back only if it was off, from a full room, their words, or the read.
 */
export function requestScope(request: Pick<Request, "body" | "draft" | "fill">): { tasks: KeptTask[]; offer: TaskId[] } {
  const said = tasksFromNote(request.body);
  const seen = tasksFromModel(request.fill?.tasks);
  const named = [...said.filter((task) => task !== "donate"), ...seen.named];
  const full = request.draft?.condition === "packed" || request.draft?.condition === "no-system";
  const tasks = startTasks(undefined, [...new Set(named)], new Set());
  return {
    tasks,
    offer: !tasks.includes("donate") && (full || said.includes("donate") || seen.offer.length > 0) ? ["donate"] : [],
  };
}

type TiePerson = { id: string; name: string; phone: string };
type TieJob = { id: string; clientId?: string; clientName: string; status: string };

/**
 * Who sent this, chosen only from the people in her book. A phone number or a full name
 * is a match. A first name that only one client has is a guess. Anything else stays unsure.
 */
export function proposeTie(
  text: string,
  people: readonly TiePerson[],
  jobs: readonly TieJob[],
  presetClientId?: string | null,
): { proposedClientId: string | null; proposedJobId: string | null; confidence: Confidence } {
  const preset = presetClientId ? people.find((person) => person.id === presetClientId) : undefined;
  const found = preset ? { person: preset, confidence: "matched" as const } : findPerson(text, people);
  if (!found) return { proposedClientId: null, proposedJobId: null, confidence: "unsure" };
  const key = personKey(found.person.name);
  const open = jobs.filter(
    (job) => isQuote(job) && (job.clientId === found.person.id || (!job.clientId && personKey(job.clientName) === key)),
  );
  return {
    proposedClientId: found.person.id,
    proposedJobId: open.length === 1 ? open[0]?.id ?? null : null,
    confidence: found.confidence,
  };
}

function findPerson(text: string, people: readonly TiePerson[]): { person: TiePerson; confidence: Confidence } | null {
  const runs = (text.match(/\d[\d\s().-]{8,}\d/g) ?? []).map(digits).filter((run) => run.length >= 10);
  for (const person of people) {
    const phone = digits(person.phone).slice(-10);
    if (phone.length === 10 && runs.some((run) => run.slice(-10) === phone)) return { person, confidence: "matched" };
  }
  const said = ` ${words(text)} `;
  const named = people.filter((person) => {
    const name = words(person.name);
    return name.includes(" ") && said.includes(` ${name} `);
  });
  if (named.length === 1 && named[0]) return { person: named[0], confidence: "matched" };
  const firsts = people.filter((person) => {
    const first = words(person.name).split(" ")[0] ?? "";
    return first.length >= 3 && said.includes(` ${first} `);
  });
  if (firsts.length !== 1 || !firsts[0]) return null;
  const first = words(firsts[0].name).split(" ")[0];
  const shared = people.filter((person) => words(person.name).split(" ")[0] === first);
  return shared.length === 1 ? { person: firsts[0], confidence: "guess" } : null;
}

/** Shapes a new request from what the capture screen saw. Status follows whether she confirmed the person. */
export function newRequest(value: unknown, id: string, at: string): Request | { error: string } {
  if (!value || typeof value !== "object") return { error: "Nothing to keep." };
  const request = cleanRequest({ ...(value as Record<string, unknown>), id, at });
  if (!request) return { error: "That request didn't save." };
  if (request.body === "" && request.imageIds.length === 0) return { error: "Add their photos or their words first." };
  return request;
}

export function cleanRequests(value: unknown): Request[] {
  if (!Array.isArray(value)) return [];
  return value.map(cleanRequest).filter((item): item is Request => item !== null).slice(0, 100);
}

function cleanRequest(value: unknown): Request | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : "";
  if (!id) return null;
  const kind = typeof body.kind === "string" && KINDS.has(body.kind as RequestKind) ? (body.kind as RequestKind) : "photo";
  const clientId = uuidOrNull(body.clientId);
  const status =
    typeof body.status === "string" && STATUSES.has(body.status as RequestStatus) ? (body.status as RequestStatus) : clientId ? "tied" : "captured";
  return {
    id,
    at: typeof body.at === "string" ? body.at.slice(0, 40) : "",
    kind,
    body: text(body.body, 2000),
    understood: text(body.understood, 240),
    clientId,
    jobId: uuidOrNull(body.jobId),
    proposedClientId: uuidOrNull(body.proposedClientId),
    proposedJobId: uuidOrNull(body.proposedJobId),
    confidence:
      typeof body.confidence === "string" && CONFIDENCE.has(body.confidence as Confidence) ? (body.confidence as Confidence) : "unsure",
    fill: body.fill && typeof body.fill === "object" ? sanitizeModelFill(body.fill) : null,
    draft: cleanDraft(body.draft),
    rangeSignedAt: isoOrNull(body.rangeSignedAt),
    status: !clientId && status === "tied" ? "captured" : status,
    source: typeof body.source === "string" && SOURCES.has(body.source as RequestSource) ? (body.source as RequestSource) : "photo",
    imageIds: Array.isArray(body.imageIds)
      ? body.imageIds.filter((item): item is string => typeof item === "string" && UUID.test(item)).slice(0, 4)
      : [],
  };
}

export function cleanDraft(value: unknown): DraftRange | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const fill = sanitizeModelFill({ service: body.service, spaceIds: body.spaceIds, rooms: body.rooms, condition: body.condition });
  if (!fill.service || !fill.condition) return null;
  const cents = ["lowCents", "highCents", "materialsCents", "travelCents", "dayRateCents"].map((key) => Number(body[key]));
  if (cents.some((amount) => !Number.isInteger(amount) || amount < 0 || amount > MAX_CENTS)) return null;
  const [lowCents = 0, highCents = 0, materialsCents = 0, travelCents = 0, dayRateCents = 0] = cents;
  if (lowCents <= 0 || highCents <= lowCents) return null;
  const lowDays = Number(body.lowDays);
  const highDays = Number(body.highDays);
  if (!Number.isFinite(lowDays) || !Number.isFinite(highDays) || lowDays <= 0 || highDays < lowDays || highDays > 40) return null;
  return {
    service: fill.service,
    spaceIds: fill.spaceIds ?? [],
    rooms: fill.rooms ?? 1,
    condition: fill.condition,
    lowCents,
    highCents,
    lowDays,
    highDays,
    materialsCents,
    travelCents,
    dayRateCents,
    room: text(body.room, 80) || "room",
    ...(body.paced === true ? { paced: true as const } : {}),
  };
}

function rangeSteps(condition: ConditionId): [ConditionId, ConditionId] {
  const index = STEPS.indexOf(condition);
  const next = STEPS[index + 1];
  if (next) return [condition, next];
  return [STEPS[index - 1] ?? condition, condition];
}

function roomName(service: ServiceId, spaceIds: readonly SpaceId[], rooms: number): string {
  if (service === "whole-home") return rooms === 1 ? "house" : `house, ${rooms} rooms,`;
  if (service === "move-in") return "unpacking";
  if (service === "dorm") return "dorm";
  if (service === "virtual") return rooms === 3 ? "3 hour video session" : "1 hour video session";
  if (service === "diy") return "written plan";
  const names = spaceIds.map((id) => (id === "kitchen" ? "kitchen" : SPACES.find((space) => space.id === id)?.name.toLowerCase() ?? "room"));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "room";
}

function roundUp(cents: number, step: number): number {
  return step > 1 ? Math.ceil(cents / step - 1e-9) * step : cents;
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

function words(value: string): string {
  return personKey(
    value
      .toLowerCase()
      .replace(/['’]s\b/g, "")
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9 ]+/g, " "),
  );
}

function uuidOrNull(value: unknown): string | null {
  return typeof value === "string" && UUID.test(value) ? value : null;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 10) return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? value.slice(0, 40) : null;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}
