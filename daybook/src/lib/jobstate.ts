// One status for a client job. Every screen reads its words and its next step from here.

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

export type Stage = "lead" | "quoted" | "booked" | "past";

export const STAGES: readonly { id: Stage; name: string }[] = [
  { id: "lead", name: "Lead" },
  { id: "quoted", name: "Quoted" },
  { id: "booked", name: "Booked" },
  { id: "past", name: "Past" },
];

export type Transition = { state: JobState; at: string };

/** What the next step does when she taps it. */
export type JobAction =
  | "price"
  | "send"
  | "nudge"
  | "deposit"
  | "schedule"
  | "calendar"
  | "done"
  | "pay"
  | "review"
  | "rebook"
  | "text"
  | "mail"
  | "call";

export type Face = {
  state: JobState;
  stage: Stage;
  stageName: string;
  statusText: string;
  nextAction: string;
  action: JobAction | null;
};

export type StateJob = {
  status: string;
  scheduledOn?: string | null;
  paidOn?: string | null;
  depositOn?: string | null;
  sentAt?: string | null;
  onCalendar?: boolean;
  phone?: string;
  email?: string;
  /** Set by withNudges: the estimate went out a while ago and nobody answered. */
  nudge?: boolean;
  invoiceNo?: number | null;
};

export type StatePerson = { id: string; name: string; phone: string; reached: boolean };

const STATE_NAME: Record<JobState, string> = {
  lead: "Lead",
  estimate_drafted: "Estimate drafted",
  estimate_sent: "Estimate out",
  accepted: "They said yes",
  deposit_paid: "Deposit in",
  scheduled: "Booked",
  in_progress: "On the visit",
  done: "Done",
  review_asked: "Review asked",
  rebook_offered: "Reset offered",
};

const STAGE_OF: Record<JobState, Stage> = {
  lead: "lead",
  estimate_drafted: "quoted",
  estimate_sent: "quoted",
  accepted: "quoted",
  deposit_paid: "booked",
  scheduled: "booked",
  in_progress: "booked",
  done: "past",
  review_asked: "past",
  rebook_offered: "past",
};

/** The forward steps. Going back to an earlier state is always allowed, so Undo and fixes work. */
const FORWARD: Record<JobState, readonly JobState[]> = {
  lead: ["estimate_drafted", "estimate_sent"],
  estimate_drafted: ["estimate_sent"],
  estimate_sent: ["accepted", "deposit_paid"],
  accepted: ["deposit_paid"],
  deposit_paid: ["scheduled"],
  scheduled: ["in_progress", "done"],
  in_progress: ["done"],
  done: ["review_asked", "rebook_offered"],
  review_asked: ["rebook_offered"],
  rebook_offered: [],
};

const STATE_IDS = new Set<string>(JOB_STATES);

export function isJobState(value: unknown): value is JobState {
  return typeof value === "string" && STATE_IDS.has(value);
}

export function stateName(state: JobState): string {
  return STATE_NAME[state];
}

export function canMove(from: JobState, to: JobState): boolean {
  if (from === to) return true;
  if (JOB_STATES.indexOf(to) < JOB_STATES.indexOf(from)) return true;
  return FORWARD[from].includes(to);
}

/** The states she can pick from the job itself: where it is, one step back, and the next steps. */
export function movesFrom(from: JobState): JobState[] {
  const index = JOB_STATES.indexOf(from);
  const back = index > 0 ? [JOB_STATES[index - 1] as JobState] : [];
  return [...back, from, ...FORWARD[from]];
}

/** Books saved before the state machine used these words. They are read once and written back in the new ones. */
export function stateFromLegacy(job: StateJob): JobState {
  if (isJobState(job.status)) return job.status;
  if (job.status === "tune_up") return "rebook_offered";
  if (job.status === "walkthrough") return job.depositOn ? "deposit_paid" : "estimate_drafted";
  if (job.status === "quoted") return job.depositOn ? "deposit_paid" : job.sentAt ? "estimate_sent" : "estimate_drafted";
  if (job.status === "booked") return job.scheduledOn ? "scheduled" : job.depositOn ? "deposit_paid" : "accepted";
  return "lead";
}

export function stateOf(job: StateJob): JobState {
  return isJobState(job.status) ? job.status : stateFromLegacy(job);
}

export function stageOf(job: StateJob): Stage {
  return STAGE_OF[stateOf(job)];
}

export function stageName(stage: Stage): string {
  return STAGES.find((item) => item.id === stage)?.name ?? "Lead";
}

export function isQuote(job: StateJob): boolean {
  return stageOf(job) === "quoted";
}

/** Deposit in, a day picked, or on the visit. */
export function isBooked(job: StateJob): boolean {
  return stageOf(job) === "booked";
}

/** A visit with a day: what the calendar and This week show. */
export function isVisit(job: StateJob): boolean {
  const state = stateOf(job);
  return (state === "scheduled" || state === "in_progress") && Boolean(job.scheduledOn);
}

export function isFinished(job: StateJob): boolean {
  return stageOf(job) === "past";
}

/** Finished and paid. Nothing on Today or Home waits on it. */
export function isSettled(job: StateJob): boolean {
  return isFinished(job) && Boolean(job.paidOn);
}

export function cleanTransitions(value: unknown): Transition[] {
  if (!Array.isArray(value)) return [];
  const rows: Transition[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const body = item as Record<string, unknown>;
    if (!isJobState(body.state)) continue;
    if (typeof body.at !== "string" || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(body.at)) continue;
    rows.push({ state: body.state, at: body.at });
  }
  return rows.slice(-40);
}

export function addTransition(log: readonly Transition[] | undefined, state: JobState, at: string): Transition[] {
  const rows = cleanTransitions(log);
  if (rows[rows.length - 1]?.state === state) return rows;
  return [...rows, { state, at }].slice(-40);
}

/** When the job last entered this state, from the log. */
export function enteredAt(job: { transitions?: readonly Transition[] }, state: JobState): string | null {
  const rows = job.transitions ?? [];
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    if (rows[index]?.state === state) return rows[index]?.at ?? null;
  }
  return null;
}

/** The one place a status and its next step are worded. */
export function jobFace(job: StateJob, today: string): Face {
  const state = stateOf(job);
  const stage = STAGE_OF[state];
  const base = { state, stage, stageName: stageName(stage), statusText: STATE_NAME[state] };
  const step = (nextAction: string, action: JobAction | null): Face => ({ ...base, nextAction, action });
  const phone = (job.phone ?? "").trim() !== "";
  const email = (job.email ?? "").trim() !== "";
  switch (state) {
    case "lead":
      return step("Start the estimate", "price");
    case "estimate_drafted":
      return step("Send the estimate", "send");
    case "estimate_sent":
      return job.nudge ? step("Nudge them", "nudge") : step("Mark deposit paid", "deposit");
    case "accepted":
      if (!job.scheduledOn) return step("Pick a date", "schedule");
      return step("Mark deposit paid", "deposit");
    case "deposit_paid":
      return step("Pick a date", "schedule");
    case "scheduled":
      if (!job.scheduledOn) return step("Pick a date", "schedule");
      if (job.scheduledOn <= today) return step("Mark it done", "done");
      if (!job.onCalendar) return step("Put it on the calendar", "calendar");
      if (phone) return step("Send a text", "text");
      if (email) return step("Send an email", "mail");
      return step("On the books", null);
    case "in_progress":
      return step("Mark it done", "done");
    case "done":
      if (!job.invoiceNo) {
        return job.paidOn
          ? { ...step("Ask for a review", "review"), statusText: "Not invoiced" }
          : { ...step("Mark paid", "pay"), statusText: "Not invoiced" };
      }
      if (!job.paidOn) return { ...step("Mark paid", "pay"), statusText: "Done, not paid" };
      return step("Ask for a review", "review");
    case "review_asked":
      return step("Offer a Reset", "rebook");
    case "rebook_offered":
      return phone ? step("Send a text", "text") : step("On the books", null);
  }
}

/** Someone in the book with no job yet. */
export function personFace(person: Pick<StatePerson, "phone" | "reached">): Face {
  const base = { state: "lead" as const, stage: "lead" as const, stageName: "Lead", statusText: "Lead" };
  if (person.phone.trim() === "") return { ...base, nextAction: "Add a phone", action: "call" };
  if (!person.reached) return { ...base, nextAction: "Call them", action: "call" };
  return { ...base, nextAction: "Price a room", action: "price" };
}

/** Which job is up first: a visit already due, money owed, a visit not on the calendar, work she owes them, then the rest. */
export function jobRank(job: StateJob, today: string): number {
  const state = stateOf(job);
  if (isSettled(job)) return 9;
  if ((state === "scheduled" || state === "in_progress") && job.scheduledOn && job.scheduledOn <= today) return 0;
  if (state === "done") return 1;
  if (state === "scheduled" && job.scheduledOn && !job.onCalendar) return 2;
  if (state === "deposit_paid" || state === "accepted" || state === "estimate_drafted" || state === "estimate_sent") return 3;
  if (state === "lead") return 4;
  if (state === "scheduled" && job.scheduledOn) return 5;
  return 6;
}

export function byRank<T extends StateJob & { id: string }>(jobs: readonly T[], today: string): T[] {
  return jobs
    .map((job, index) => ({ job, index }))
    .sort(
      (a, b) =>
        jobRank(a.job, today) - jobRank(b.job, today) ||
        ([0, 2, 5].includes(jobRank(a.job, today)) ? (a.job.scheduledOn ?? "").localeCompare(b.job.scheduledOn ?? "") : 0) ||
        a.index - b.index,
    )
    .map((row) => row.job);
}

/** The job a client row speaks for: the one up first, or the newest finished one. */
export function currentJob<T extends StateJob & { id: string }>(jobs: readonly T[], today: string): T | null {
  const open = jobs.filter((job) => !isSettled(job));
  if (open.length > 0) return byRank(open, today)[0] ?? null;
  return [...jobs].sort((a, b) => (b.scheduledOn ?? "").localeCompare(a.scheduledOn ?? ""))[0] ?? null;
}

export function ownJobs<T extends { clientId?: string; clientName: string }>(person: { id: string; name: string }, jobs: readonly T[]): T[] {
  const key = person.name.trim().toLowerCase().replace(/\s+/g, " ");
  return jobs.filter((job) => job.clientId === person.id || (!job.clientId && job.clientName.trim().toLowerCase().replace(/\s+/g, " ") === key));
}

export function clientFace<T extends StateJob & { id: string; clientId?: string; clientName: string }>(
  person: StatePerson,
  jobs: readonly T[],
  today: string,
): Face & { job: T | null } {
  const job = currentJob(ownJobs(person, jobs), today);
  return job ? { ...jobFace(job, today), job } : { ...personFace(person), job: null };
}

/** This week runs from Monday through the next seven days, so a visit later this week or early next is never missed. */
export function weekWindow(today: string): { start: string; end: string } {
  const date = new Date(`${today}T12:00:00Z`);
  const fromMonday = (date.getUTCDay() + 6) % 7;
  const start = new Date(date);
  start.setUTCDate(date.getUTCDate() - fromMonday);
  const end = new Date(date);
  end.setUTCDate(date.getUTCDate() + 6);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export function inThisWeek(job: StateJob, today: string): boolean {
  if (!isVisit(job) || !job.scheduledOn) return false;
  const { start, end } = weekWindow(today);
  return job.scheduledOn >= start && job.scheduledOn <= end;
}
