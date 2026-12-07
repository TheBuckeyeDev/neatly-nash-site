// What she does with a job today. One next step, not a list of tools.

import { spokenDate } from "./connections";

export type DayJob = {
  id: string;
  clientName: string;
  serviceName: string;
  town: string;
  status: string;
  totalCents: number;
  scheduledOn: string | null;
  phone: string;
  email: string;
};

export type DayAction = "book" | "text" | "mail" | "done";

export type DayCard = {
  id: string;
  clientName: string;
  detail: string;
  when: string;
  cents: number;
  action: DayAction | null;
  label: string;
};

const OPEN = new Set(["walkthrough", "quoted"]);
const ON_CALENDAR = new Set(["booked", "in_progress"]);
const FINISHED = new Set(["done", "tune_up"]);

export function planDay(jobs: readonly DayJob[], today: string): { next: DayCard | null; waiting: DayCard[] } {
  const active = jobs.filter((job) => !FINISHED.has(job.status));
  const upcoming = active
    .filter((job) => job.scheduledOn && job.scheduledOn >= today)
    .slice()
    .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""));
  const nextJob =
    upcoming[0] ?? active.find((job) => OPEN.has(job.status)) ?? active.find((job) => ON_CALENDAR.has(job.status)) ?? null;
  const rest = active.filter((job) => job.id !== nextJob?.id).slice(0, 6);
  return {
    next: nextJob ? toCard(nextJob, today) : null,
    waiting: rest.map((job) => toCard(job, today)),
  };
}

function toCard(job: DayJob, today: string): DayCard {
  const step = actionFor(job, today);
  return {
    id: job.id,
    clientName: job.clientName,
    detail: [job.serviceName, job.town].filter(Boolean).join(" · "),
    when: job.scheduledOn ? spokenDate(job.scheduledOn) : "No date",
    cents: job.totalCents,
    action: step?.action ?? null,
    label: step?.label ?? "",
  };
}

function actionFor(job: DayJob, today: string): { action: DayAction; label: string } | null {
  if (OPEN.has(job.status)) return { action: "book", label: "Book" };
  if (ON_CALENDAR.has(job.status) && job.scheduledOn && job.scheduledOn <= today) return { action: "done", label: "It's done" };
  if (job.phone.trim()) return { action: "text", label: "Send a text" };
  if (job.email.trim()) return { action: "mail", label: "Send an email" };
  return null;
}
