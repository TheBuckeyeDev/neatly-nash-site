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

export type SpaceCheck = {
  spaceId: SpaceId;
  done: InstallStep[];
  /** Crew member doing this space. Empty until she says. */
  who: string;
};

const STEP_IDS = new Set<string>(INSTALL_STEPS.map((step) => step.id));

export function checklistFor(spaceIds: readonly string[], existing: readonly SpaceCheck[] = [], assigneeId = ""): SpaceCheck[] {
  return [...new Set(spaceIds)].flatMap((id) => {
    if (!isSpaceId(id)) return [];
    const have = existing.find((row) => row.spaceId === id);
    return [{ spaceId: id, done: have?.done ?? [], who: have?.who || assigneeId }];
  });
}

export function toggleStep(list: readonly SpaceCheck[], spaceId: SpaceId, step: InstallStep): SpaceCheck[] {
  return list.map((row) =>
    row.spaceId === spaceId
      ? { ...row, done: row.done.includes(step) ? row.done.filter((item) => item !== step) : [...row.done, step] }
      : row,
  );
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
    rows.push({ spaceId, done, who });
  }
  return rows;
}
