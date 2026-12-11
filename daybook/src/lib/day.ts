// What she does with a job today. One next step, not a list of tools.

import { spokenDate } from "./connections";
import { jobFace, personFace, type JobState } from "./jobstate";

export type DayJob = {
  id: string;
  clientName: string;
  clientId?: string;
  serviceName: string;
  town: string;
  status: string;
  totalCents: number;
  scheduledOn: string | null;
  phone: string;
  email: string;
  onCalendar?: boolean;
  paidOn?: string | null;
  depositOn?: string | null;
  transitions?: { state: JobState; at: string }[] | null;
  /** Set by withNudges: the estimate went out two days ago and nobody answered. */
  nudge?: boolean;
};

export type DayLead = {
  id: string;
  name: string;
  phone: string;
  town: string;
  from: string;
  reached: boolean;
};

export type DayAction = "book" | "text" | "mail" | "done" | "calendar" | "pay" | "call" | "price";

export type DayCard = {
  id: string;
  kind: "job" | "lead";
  clientName: string;
  detail: string;
  when: string;
  cents: number;
  action: DayAction | null;
  label: string;
  statusText: string;
  state: JobState;
};

const OPEN = new Set(["walkthrough", "quoted"]);
const ON_CALENDAR = new Set(["booked", "in_progress"]);

export function planDay(
  jobs: readonly DayJob[],
  today: string,
  leads: readonly DayLead[] = [],
): { next: DayCard | null; waiting: DayCard[]; owedCents: number } {
  const owedCents = jobs.filter((job) => job.status === "done" && !job.paidOn).reduce((sum, job) => sum + job.totalCents, 0);
  const active = jobs.filter((job) => !settled(job));
  const overdue = active
    .filter((job) => ON_CALENDAR.has(job.status) && job.scheduledOn && job.scheduledOn <= today)
    .slice()
    .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""));
  const upcoming = active
    .filter((job) => job.scheduledOn && job.scheduledOn > today)
    .slice()
    .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""));
  const unpaid = active.find((job) => job.status === "done" && !job.paidOn) ?? null;
  const nextJob =
    overdue[0] ??
    unpaid ??
    upcoming[0] ??
    active.find((job) => OPEN.has(job.status)) ??
    active.find((job) => job.status === "lead") ??
    active.find((job) => ON_CALENDAR.has(job.status)) ??
    null;
  const rest = active.filter((job) => job.id !== nextJob?.id);
  let next: DayCard | null = nextJob ? toCard(nextJob, today) : null;
  let waiting = [...rest.map((job) => toCard(job, today)), ...jobs.filter(settled).map((job) => toCard(job, today))];

  const fresh = leads.filter((lead) => !lead.reached && lead.phone.trim() !== "" && !hasWork(lead, jobs));
  const toPrice = leads.filter((lead) => (lead.reached || lead.phone.trim() === "") && !hasWork(lead, jobs));
  const leadCards = [...fresh.map(callCard), ...toPrice.map(priceCard)];
  const hold = next?.state === "scheduled" || next?.state === "in_progress" || next?.action === "done" || next?.action === "pay";
  if (!hold && leadCards[0]) {
    if (next) waiting = [next, ...waiting];
    next = leadCards[0];
    waiting = [...leadCards.slice(1), ...waiting];
  } else if (leadCards.length > 0) {
    waiting = [...leadCards, ...waiting];
  }

  return { next, waiting, owedCents };
}

function toCard(job: DayJob, today: string): DayCard {
  const face = jobFace(job);
  return {
    id: job.id,
    kind: "job",
    clientName: job.clientName,
    detail: [job.serviceName, job.town].filter(Boolean).join(" · "),
    when: job.scheduledOn ? spokenDate(job.scheduledOn) : "No date",
    cents: job.totalCents,
    action: actionFor(job, today, face.state),
    label: face.nextAction,
    statusText: face.statusText,
    state: face.state,
  };
}

function callCard(lead: DayLead): DayCard {
  return leadCard(lead, "call");
}

function priceCard(lead: DayLead): DayCard {
  const face = personFace(lead);
  return leadCard(lead, face.nextAction === "Price a room" ? "price" : "call");
}

function leadCard(lead: DayLead, action: DayAction): DayCard {
  const face = personFace(lead);
  return {
    id: lead.id,
    kind: "lead",
    clientName: lead.name,
    detail: [lead.from, lead.town].filter(Boolean).join(" · ") || "New lead",
    when: "No date",
    cents: 0,
    action,
    label: face.nextAction,
    statusText: face.statusText,
    state: face.state,
  };
}

function actionFor(job: DayJob, today: string, state: JobState): DayAction | null {
  if (state === "lead" || state === "estimate_drafted") return "price";
  if (state === "estimate_sent") return job.phone.trim() ? "text" : job.email.trim() ? "mail" : "text";
  if (state === "accepted" || state === "deposit_paid") return "book";
  if (state === "scheduled" && job.scheduledOn && job.scheduledOn <= today) return "done";
  if (state === "scheduled") return job.phone.trim() ? "text" : "calendar";
  if (state === "in_progress") return "done";
  if (state === "done" && !job.paidOn) return "pay";
  if (state === "review_asked" || state === "rebook_offered") return job.phone.trim() ? "text" : null;
  if (job.phone.trim()) return "text";
  if (job.email.trim()) return "mail";
  return null;
}

function settled(job: DayJob): boolean {
  if (job.status === "tune_up") return true;
  return job.status === "done" && Boolean(job.paidOn);
}

function hasWork(lead: DayLead, jobs: readonly DayJob[]): boolean {
  const key = lead.name.trim().toLowerCase().replace(/\s+/g, " ");
  return jobs.some((job) => job.clientId === lead.id || job.clientName.trim().toLowerCase().replace(/\s+/g, " ") === key);
}
