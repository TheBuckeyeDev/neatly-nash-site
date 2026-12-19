/** Remembered on the phone. Not a field on the book. */
export const TOUR_KEY = "neatly-os-price-tour";

export const TOUR_BEATS = [
  { title: "The room", line: "Start with a photo, or tap the rooms. Whole house is here too." },
  { title: "How full", line: "Pretty neat runs short. Stuffed runs long." },
  { title: "Who is coming", line: "One organizer is the day rate. Add someone only if more are coming." },
  { title: "Name and save", line: "Add a name and save. Town, supplies, and the kind of visit are under More." },
] as const;

type Memory = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function tourSeen(memory: Pick<Memory, "getItem">): boolean {
  try {
    return memory.getItem(TOUR_KEY) === "seen";
  } catch {
    return true;
  }
}

export function markTourSeen(memory: Pick<Memory, "setItem">): void {
  try {
    memory.setItem(TOUR_KEY, "seen");
  } catch {
    // Private mode can refuse the write. The tour still closes for this visit.
  }
}
