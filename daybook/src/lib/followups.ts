// After a visit is done, three notes go on the calendar: a review, a check-in, and a Reset visit.

export type FollowKind = "review" | "checkin" | "reset";

export type FollowUp = {
  kind: FollowKind;
  on: string;
  done?: boolean;
};

const KINDS = new Set<FollowKind>(["review", "checkin", "reset"]);

export function planFollowUps(today: string): FollowUp[] {
  return [
    { kind: "review", on: plusDays(today, 2) },
    { kind: "checkin", on: plusDays(today, 30) },
    { kind: "reset", on: plusDays(today, 90) },
  ];
}

export function nextFollowUp(list: readonly FollowUp[] | undefined): FollowUp | null {
  return (list ?? []).filter((item) => !item.done).slice().sort((a, b) => a.on.localeCompare(b.on))[0] ?? null;
}

export function followLabel(kind: FollowKind): string {
  if (kind === "review") return "Ask for a review";
  if (kind === "checkin") return "Check in";
  return "Offer a Reset visit";
}

export function followText(name: string, kind: FollowKind): string {
  const first = name.trim().split(/\s+/)[0] || "there";
  if (kind === "review") return `Hi ${first}, if you have a minute, a short review helps other people find me. No pressure.`;
  if (kind === "checkin") return `Hi ${first}, checking in to see how the space is holding up.`;
  return `Hi ${first}, it's been a while. A Reset visit can put it back if you want one.`;
}

export function cleanFollowUps(value: unknown): FollowUp[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows: FollowUp[] = [];
  for (const raw of value.slice(0, 6)) {
    if (!raw || typeof raw !== "object") continue;
    const body = raw as Record<string, unknown>;
    const kind = typeof body.kind === "string" && KINDS.has(body.kind as FollowKind) ? (body.kind as FollowKind) : null;
    const on = typeof body.on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.on) ? body.on : "";
    if (!kind || !on || rows.some((row) => row.kind === kind)) continue;
    rows.push({ kind, on, ...(body.done === true ? { done: true } : {}) });
  }
  return rows.length > 0 ? rows : undefined;
}

function plusDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, (day ?? 1) + days)).toISOString().slice(0, 10);
}
