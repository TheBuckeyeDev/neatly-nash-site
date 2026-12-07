// A visit has a start and an end. Empty means the time is not set yet.

export function cleanClock(value: unknown): string | null | { error: string } {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return { error: "A time looks like 9:00." };
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { error: "A time looks like 9:00." };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return { error: "That time isn't on the clock." };
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

export function clocksInOrder(start: string | null, end: string | null): { error: string } | null {
  if (!start || !end) return null;
  if (start >= end) return { error: "The visit has to end after it starts." };
  return null;
}

export function spokenClock(value: string): string {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const suffix = hour >= 12 ? "PM" : "AM";
  const shown = hour % 12 || 12;
  return minute === 0 ? `${shown} ${suffix}` : `${shown}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function spokenSpan(start?: string | null, end?: string | null): string {
  if (!start) return "";
  if (!end) return spokenClock(start);
  return `${spokenClock(start)}–${spokenClock(end)}`;
}
