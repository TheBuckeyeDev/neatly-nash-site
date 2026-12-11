// The install day, one space at a time: edit, sort, contain, label, then a photo.
// The clock starts at the first check and prefills "how long did it take?"

import { isSpaceId, type SpaceId } from "./pricing";

export const INSTALL_STEPS = [
  { id: "edit", name: "Edit" },
  { id: "sort", name: "Sort" },
  { id: "contain", name: "Contain" },
  { id: "label", name: "Label" },
  { id: "photo", name: "Photo" },
] as const;

export type InstallStep = (typeof INSTALL_STEPS)[number]["id"];

export type Tally = {
  donate: number;
  trash: number;
  back: number;
  moved: number;
  aside: number;
  asideOn: string;
  destination: string;
  receiptId?: string;
};

export type SpaceCheck = {
  spaceId: SpaceId;
  done: InstallStep[];
  /** Crew member doing this space. Empty until she says. */
  who: string;
  /** The before photo for this space, kept on the phone. */
  beforeId?: string;
  /** The after photo for this space, kept on the phone. */
  afterId?: string;
  tally?: Tally;
};

const STEP_IDS = new Set<string>(INSTALL_STEPS.map((step) => step.id));

export function checklistFor(spaceIds: readonly string[], existing: readonly SpaceCheck[] = [], assigneeId = ""): SpaceCheck[] {
  return [...new Set(spaceIds)].flatMap((id) => {
    if (!isSpaceId(id)) return [];
    const have = existing.find((row) => row.spaceId === id);
    return [
      {
        spaceId: id,
        done: have?.done ?? [],
        who: have?.who || assigneeId,
        ...(have?.beforeId ? { beforeId: have.beforeId } : {}),
        ...(have?.afterId ? { afterId: have.afterId } : {}),
        ...(have?.tally ? { tally: have.tally } : {}),
      },
    ];
  });
}

export function toggleStep(list: readonly SpaceCheck[], spaceId: SpaceId, step: InstallStep): SpaceCheck[] {
  return list.map((row) =>
    row.spaceId === spaceId
      ? { ...row, done: row.done.includes(step) ? row.done.filter((item) => item !== step) : [...row.done, step] }
      : row,
  );
}

export function withBefore(list: readonly SpaceCheck[], spaceId: SpaceId, beforeId: string): SpaceCheck[] {
  return list.map((row) => (row.spaceId === spaceId ? { ...row, beforeId } : row));
}

export function withAfter(list: readonly SpaceCheck[], spaceId: SpaceId, afterId: string): SpaceCheck[] {
  return list.map((row) => (row.spaceId === spaceId ? { ...row, afterId } : row));
}

export function withTally(list: readonly SpaceCheck[], spaceId: SpaceId, tally: Tally): SpaceCheck[] {
  return list.map((row) => (row.spaceId === spaceId ? { ...row, tally } : row));
}

const EMPTY_TALLY: Tally = { donate: 0, trash: 0, back: 0, moved: 0, aside: 0, asideOn: "", destination: "" };

export function tallyOf(row: SpaceCheck): Tally {
  return row.tally ?? EMPTY_TALLY;
}

export function withWho(list: readonly SpaceCheck[], spaceId: SpaceId, who: string): SpaceCheck[] {
  return list.map((row) => (row.spaceId === spaceId ? { ...row, who } : row));
}

/** Quarter days from the first check to now. Null when the clock doesn't make sense. */
export function elapsedDays(startedAt: string, now: string, hoursPerDay: number): number | null {
  const start = Date.parse(startedAt);
  const end = Date.parse(now);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const hours = (end - start) / 3_600_000;
  if (hours < 0.25 || hours > 24 * 14 || hoursPerDay <= 0) return null;
  return Math.min(20, Math.max(0.25, Math.round((hours / hoursPerDay) * 4) / 4));
}

export function cleanChecklist(value: unknown): SpaceCheck[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows: SpaceCheck[] = [];
  for (const raw of value.slice(0, 20)) {
    if (!raw || typeof raw !== "object") continue;
    const body = raw as Record<string, unknown>;
    const spaceId = typeof body.spaceId === "string" ? body.spaceId : "";
    if (!isSpaceId(spaceId) || rows.some((row) => row.spaceId === spaceId)) continue;
    const done = Array.isArray(body.done)
      ? body.done.filter((step): step is InstallStep => typeof step === "string" && STEP_IDS.has(step))
      : [];
    const who = typeof body.who === "string" && /^[0-9a-f-]{36}$/i.test(body.who) ? body.who : "";
    const beforeId = typeof body.beforeId === "string" && /^[0-9a-f-]{36}$/i.test(body.beforeId) ? body.beforeId : "";
    const afterId = typeof body.afterId === "string" && /^[0-9a-f-]{36}$/i.test(body.afterId) ? body.afterId : "";
    const tally = cleanTally(body.tally);
    rows.push({
      spaceId,
      done,
      who,
      ...(beforeId ? { beforeId } : {}),
      ...(afterId ? { afterId } : {}),
      ...(tally ? { tally } : {}),
    });
  }
  return rows;
}

function countOf(value: unknown): number {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= 99 ? number : 0;
}

function cleanTally(value: unknown): Tally | undefined {
  if (!value || typeof value !== "object") return undefined;
  const body = value as Record<string, unknown>;
  const tally: Tally = {
    donate: countOf(body.donate),
    trash: countOf(body.trash),
    back: countOf(body.back),
    moved: countOf(body.moved),
    aside: countOf(body.aside),
    asideOn: typeof body.asideOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.asideOn) ? body.asideOn : "",
    destination: typeof body.destination === "string" ? body.destination.trim().slice(0, 80) : "",
  };
  const receiptId = typeof body.receiptId === "string" && /^[0-9a-f-]{36}$/i.test(body.receiptId) ? body.receiptId : "";
  if (receiptId) tally.receiptId = receiptId;
  const empty = tally.donate + tally.trash + tally.back + tally.moved + tally.aside === 0 && tally.asideOn === "" && tally.destination === "" && !receiptId;
  return empty ? undefined : tally;
}
