// One state for a client job. Every screen reads the words from here.

export const JOB_STATES = [
  "lead",
  "estimate_drafted",
  "estimate_sent",
  "accepted",
  "deposit_paid",
  "scheduled",
  "in_progress",
  "done",
  "review_asked",
  "rebook_offered",
] as const;

export type JobState = (typeof JOB_STATES)[number];

export type JobTransition = {
  state: JobState;
  at: string;
};

export type StatefulJob = {
  status: string;
  scheduledOn?: string | null;
  paidOn?: string | null;
  depositOn?: string | null;
  transitions?: readonly JobTransition[] | null;
};

export type JobFace = {
  state: JobState;
  statusText: string;
  nextAction: string;
};

const COPY: Record<JobState, { statusText: string; nextAction: string }> = {
  lead: { statusText: "Lead", nextAction: "Start the estimate" },
  estimate_drafted: { statusText: "Estimate started", nextAction: "Send the estimate" },
  estimate_sent: { statusText: "Estimate out", nextAction: "Nudge them" },
  accepted: { statusText: "They said yes", nextAction: "Mark deposit paid" },
  deposit_paid: { statusText: "Deposit in", nextAction: "Pick a day" },
  scheduled: { statusText: "Booked", nextAction: "On the books" },
  in_progress: { statusText: "On the visit", nextAction: "Finish visit" },
  done: { statusText: "Done", nextAction: "Ask for a review" },
  review_asked: { statusText: "Review asked", nextAction: "Check in" },
  rebook_offered: { statusText: "Reset offered", nextAction: "Call them" },
};

const STATE_IDS = new Set<string>(JOB_STATES);

export function isJobState(value: string): value is JobState {
  return STATE_IDS.has(value);
}

export function cleanTransitions(value: unknown): JobTransition[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows: JobTransition[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const body = item as Record<string, unknown>;
    if (typeof body.state !== "string" || !isJobState(body.state)) continue;
    if (typeof body.at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(body.at)) continue;
    rows.push({ state: body.state, at: body.at });
  }
  return rows.length > 0 ? rows.slice(-20) : undefined;
}

export function appendTransition(existing: readonly JobTransition[] | null | undefined, state: JobState, at: string): JobTransition[] {
  const prior = cleanTransitions(existing) ?? [];
  const last = prior[prior.length - 1];
  if (last?.state === state) return prior;
  return [...prior, { state, at }];
}

/** The state implied by the older status field, before a transition log exists. */
export function stateFromRecord(job: StatefulJob): JobState {
  if (job.status === "tune_up" || job.status === "rebook_offered") return "rebook_offered";
  if (job.status === "review_asked") return "review_asked";
  if (job.status === "done") return "done";
  if (job.status === "in_progress") return "in_progress";
  if (job.status === "scheduled" || (job.status === "booked" && Boolean(job.scheduledOn))) return "scheduled";
  if (job.status === "deposit_paid" || Boolean(job.depositOn)) return "deposit_paid";
  if (job.status === "accepted" || (job.status === "booked" && !job.scheduledOn)) return "accepted";
  if (job.status === "estimate_sent" || job.status === "quoted") return "estimate_sent";
  if (job.status === "estimate_drafted" || job.status === "walkthrough") return "estimate_drafted";
  return "lead";
}

export function currentState(job: StatefulJob): JobState {
  const logged = cleanTransitions(job.transitions);
  const last = logged?.[logged.length - 1];
  return last?.state ?? stateFromRecord(job);
}

export function jobFace(job: StatefulJob): JobFace {
  const state = currentState(job);
  const copy = COPY[state];
  if (state === "done" && !job.paidOn) return { state, statusText: copy.statusText, nextAction: "Ask them to pay" };
  return { state, statusText: copy.statusText, nextAction: copy.nextAction };
}

/** A person with no job yet. The words still come from this file. */
export function personFace(person: { phone?: string; reached?: boolean }): JobFace {
  const phone = person.phone?.trim() ?? "";
  if (phone === "") return { state: "lead", statusText: "Lead", nextAction: "Add a phone" };
  if (!person.reached) return { state: "lead", statusText: "Lead", nextAction: "Call them" };
  return { state: "lead", statusText: "Lead", nextAction: "Price a room" };
}

/** Monday through Sunday of the calendar week that holds today. */
export function weekRange(today: string): { start: string; end: string } {
  const date = new Date(`${today}T12:00:00Z`);
  const weekday = date.getUTCDay();
  const fromMonday = weekday === 0 ? 6 : weekday - 1;
  const start = new Date(date);
  start.setUTCDate(date.getUTCDate() - fromMonday);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export function inThisWeek(day: string | null | undefined, today: string): boolean {
  if (!day) return false;
  const range = weekRange(today);
  return day >= range.start && day <= range.end;
}

/** Booked, with a date, is a scheduled visit even when it was never put on the calendar by hand. */
export function scheduledThisWeek(job: StatefulJob, today: string): boolean {
  const state = currentState(job);
  if (state !== "scheduled" && state !== "in_progress") return false;
  if (job.paidOn) return false;
  return inThisWeek(job.scheduledOn, today);
}
