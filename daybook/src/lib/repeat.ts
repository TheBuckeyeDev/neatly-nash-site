// A cleaner's next visit. The date moves. The price stays the one already on the job.

export type Repeat = "weekly" | "biweekly" | "monthly";

const REPEATS = new Set<Repeat>(["weekly", "biweekly", "monthly"]);

export function cleanRepeat(value: unknown): Repeat | null {
  return typeof value === "string" && REPEATS.has(value as Repeat) ? (value as Repeat) : null;
}

/** The following visit. Weekly is 7 days, every other week is 14, monthly is the same day next month. */
export function nextOn(day: string, repeat: Repeat): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return null;
  if (repeat === "weekly") date.setUTCDate(date.getUTCDate() + 7);
  else if (repeat === "biweekly") date.setUTCDate(date.getUTCDate() + 14);
  else date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 10);
}

export function repeatLabel(repeat: Repeat): string {
  if (repeat === "weekly") return "Every week";
  if (repeat === "biweekly") return "Every other week";
  return "Every month";
}
