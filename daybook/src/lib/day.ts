// What she does with a job today. One next step, not a list of tools.

import { spokenDate } from "./connections";
import { byRank, isSettled, jobFace, ownJobs, personFace, stateOf, type JobAction } from "./jobstate";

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
  /** Set by withNudges: the estimate went out a while ago and nobody answered. */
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
