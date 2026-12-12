// What she does with a job today. One next step, not a list of tools.

import { spokenDate } from "./connections";
import { byRank, isFinished, isSettled, jobFace, ownJobs, personFace, stateOf, type JobAction } from "./jobstate";
import { SPACES } from "./pricing";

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
  sentAt?: string | null;
  notes?: string;
  startsAt?: string | null;
  visit?: { spaceIds: readonly string[] };
  /** Set by withNudges: the estimate went out a while ago and nobody answered. */
  nudge?: boolean;
  invoiceNo?: number | null;
};

export type DayLead = {
  id: string;
  name: string;
  phone: string;
  town: string;
  from: string;
  reached: boolean;
};

export type DayAction = JobAction;

export type DayCard = {
  id: string;
  kind: "job" | "lead";
  clientName: string;
  detail: string;
  when: string;
  cents: number;
  action: DayAction | null;
  /** The next step, worded by jobFace. */
  label: string;
  /** Where the work stands, worded by jobFace. */
  status: string;
};

export function planDay(
  jobs: readonly DayJob[],
  today: string,
  leads: readonly DayLead[] = [],
): { next: DayCard | null; waiting: DayCard[]; owedCents: number } {
  const owedCents = jobs.filter((job) => stateOf(job) === "done" && !job.paidOn).reduce((sum, job) => sum + job.totalCents, 0);
  const active = byRank(
    jobs.filter((job) => !isSettled(job)),
    today,
  );
  const nextJob = active[0] ?? null;
  const rest = active.slice(1);
  let next: DayCard | null = nextJob ? dayCard(nextJob, today) : null;
  let waiting = rest.map((job) => dayCard(job, today));

  const loose = leads.filter((lead) => !hasWork(lead, jobs));
  const fresh = loose.filter((lead) => !lead.reached && lead.phone.trim() !== "");
  const toPrice = loose.filter((lead) => lead.reached || lead.phone.trim() === "");
  const missingInvoice = jobs.filter((job) => isFinished(job) && !job.invoiceNo && !active.some((item) => item.id === job.id));
  const needsDate = jobs.filter((job) => stateOf(job) === "accepted" && !job.scheduledOn && nextJob?.id !== job.id);
  waiting = [
    ...needsDate.map((job) => dayCard(job, today)),
    ...missingInvoice.map((job) => dayCard(job, today)),
    ...waiting.filter((card) => !needsDate.some((job) => job.id === card.id)),
  ];

  const leadCards = [...fresh, ...toPrice].map(leadCard);
  const hold = next?.action === "done" || next?.action === "pay" || next?.action === "calendar";
  if (!hold && leadCards[0]) {
    if (next) waiting = [next, ...waiting];
    next = leadCards[0];
    waiting = [...leadCards.slice(1), ...waiting];
  } else if (leadCards.length > 0) {
    waiting = [...leadCards, ...waiting];
  }

  return { next, waiting: waiting.slice(0, 6), owedCents };
}

export function dayCard(job: DayJob, today: string): DayCard {
  const face = jobFace(job, today);
  return {
    id: job.id,
    kind: "job",
    clientName: job.clientName,
    detail: [job.serviceName, job.town].filter(Boolean).join(" · "),
    when: job.scheduledOn ? spokenDate(job.scheduledOn) : "No date",
    cents: job.totalCents,
    action: face.action,
    label: face.nextAction,
    status: face.statusText,
  };
}

function leadCard(lead: DayLead): DayCard {
  const face = personFace(lead);
  return {
    id: lead.id,
    kind: "lead",
    clientName: lead.name,
    detail: [lead.from, lead.town].filter(Boolean).join(" · ") || "New lead",
    when: "No date",
    cents: 0,
    action: face.action,
    label: face.nextAction,
    status: face.statusText,
  };
}

function hasWork(lead: DayLead, jobs: readonly DayJob[]): boolean {
  return ownJobs(lead, jobs).length > 0;
}

export type TodayStop = {
  id: string;
  clientName: string;
  town: string;
  mapsUrl: string;
  driveMinutes: number;
  from: string;
  serviceName: string;
  rooms: string[];
  notes: string;
  startsAt: string | null;
  statusText: string;
  nextAction: string;
};

/** Visits on this calendar day, earliest first. */
export function todayStops(jobs: readonly DayJob[], today: string, baseTown = "Mount Juliet"): TodayStop[] {
  const due = jobs
    .filter((job) => {
      const state = stateOf(job);
      return job.scheduledOn === today && (state === "scheduled" || state === "in_progress");
    })
    .slice()
    .sort((a, b) => `${a.startsAt ?? "99"}${a.clientName}`.localeCompare(`${b.startsAt ?? "99"}${b.clientName}`));
  let previous = baseTown;
  return due.map((job) => {
    const face = jobFace(job, today);
    const town = job.town.trim();
    const stop: TodayStop = {
      id: job.id,
      clientName: job.clientName,
      town,
      mapsUrl: mapsUrl(town),
      driveMinutes: driveMinutes(previous, town),
      from: previous,
      serviceName: job.serviceName,
      rooms: (job.visit?.spaceIds ?? []).map(roomName),
      notes: job.notes?.trim() ?? "",
      startsAt: job.startsAt ?? null,
      statusText: face.statusText,
      nextAction: face.nextAction,
    };
    if (town) previous = town;
    return stop;
  });
}

/** A review ask shows the day after the job is marked paid, not the same day. */
export function reviewIsDue(job: Pick<DayJob, "status" | "paidOn">, today: string): boolean {
  if (stateOf(job) !== "done" || !job.paidOn) return false;
  return job.paidOn < today;
}

export function nextVisitAfter(jobs: readonly DayJob[], today: string): { clientName: string; when: string } | null {
  const next = jobs
    .filter((job) => {
      const state = stateOf(job);
      return job.scheduledOn && job.scheduledOn > today && (state === "scheduled" || state === "in_progress");
    })
    .slice()
    .sort((a, b) => `${a.scheduledOn}${a.startsAt ?? ""}`.localeCompare(`${b.scheduledOn}${b.startsAt ?? ""}`))[0];
  if (!next?.scheduledOn) return null;
  return { clientName: next.clientName, when: spokenDate(next.scheduledOn) };
}

export function nothingToday(next: { clientName: string; when: string } | null): string {
  if (!next) return "Nothing on today.";
  return `Nothing on today. Next visit is ${next.clientName} on ${next.when}.`;
}

export function driveMinutes(fromTown: string, toTown: string): number {
  const from = normTown(fromTown);
  const to = normTown(toTown);
  if (from === "" || to === "") return 0;
  if (from === to) return 12;
  return 28;
}

export function mapsUrl(town: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${town.trim()} TN`)}`;
}

function roomName(id: string): string {
  return SPACES.find((space) => space.id === id)?.name ?? id;
}

function normTown(town: string): string {
  return town.toLowerCase().replace(/\./g, " ").replace(/\s+/g, " ").trim().replace(/^mt\b/, "mount");
}
