// A first open should already be a day she can run. These people stay until she writes her own book.

import { DEFAULT_CONNECTIONS, type Connections } from "./connections";
import { CREW_HELPER, type CrewMember, defaultCrew } from "./crew";
import type { Expense } from "./ledger";
import type { Person } from "./clients";
import type { SavedJob } from "./book";
import { DEFAULT_SETTINGS, priceQuote, serviceName, type Quote, type QuoteInput, type Settings } from "./pricing";
import { JOB_STATES, type JobState, type Transition } from "./jobstate";

export const DEMO_MAYA = "a1111111-1111-4111-8111-111111111111";
export const DEMO_MAYA_JOB = "a1111111-1111-4111-8111-111111111101";
export const DEMO_JORDAN = "b2222222-2222-4222-8222-222222222222";
export const DEMO_JORDAN_JOB = "b2222222-2222-4222-8222-222222222202";
export const DEMO_SAM = "c3333333-3333-4333-8333-333333333333";
export const DEMO_AVERY = "d4444444-4444-4444-8444-444444444444";
export const DEMO_AVERY_JOB = "d4444444-4444-4444-8444-444444444401";
export const DEMO_DREW = "e5555555-5555-4555-8555-555555555555";
export const DEMO_CASEY = "f1111111-1111-4111-8111-111111111111";
export const DEMO_CASEY_JOB = "f1111111-1111-4111-8111-111111111101";
export const DEMO_PRIYA = "f2222222-2222-4222-8222-222222222222";
export const DEMO_PRIYA_JOB = "f2222222-2222-4222-8222-222222222202";
export const DEMO_HELEN = "f3333333-3333-4333-8333-333333333333";
export const DEMO_HELEN_JOB = "f3333333-3333-4333-8333-333333333301";
export const DEMO_NOAH = "f4444444-4444-4444-8444-444444444444";
export const DEMO_NOAH_JOB = "f4444444-4444-4444-8444-444444444401";
export const DEMO_ROBIN = "f5555555-5555-4555-8555-555555555555";
export const DEMO_ROBIN_JOB = "f5555555-5555-4555-8555-555555555501";
export const DEMO_SASHA = "f8888888-8888-4888-8888-888888888888";
export const DEMO_SASHA_JOB = "f8888888-8888-4888-8888-888888888801";
export const DEMO_QUINN = "f9999999-9999-4999-8999-999999999999";
export const DEMO_QUINN_JOB = "f9999999-9999-4999-8999-999999999901";
export const DEMO_EXPENSE = "faaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

const ORIGINAL_JOBS = [DEMO_MAYA_JOB, DEMO_JORDAN_JOB];
const DEMO_JOBS = new Set([
  DEMO_MAYA_JOB,
  DEMO_JORDAN_JOB,
  DEMO_AVERY_JOB,
  DEMO_CASEY_JOB,
  DEMO_PRIYA_JOB,
  DEMO_HELEN_JOB,
  DEMO_NOAH_JOB,
  DEMO_ROBIN_JOB,
  DEMO_SASHA_JOB,
  DEMO_QUINN_JOB,
]);

/** A book saved before the sample flag existed is the sample while every job in it is a sample job. */
export function looksLikeSample(jobs: readonly { id: string }[]): boolean {
  return jobs.length > 0 && jobs.every((job) => DEMO_JOBS.has(job.id));
}
const ORIGINAL_CLIENTS = [DEMO_MAYA, DEMO_JORDAN, DEMO_SAM];

export type DemoShelf = {
  settings: Settings;
  jobs: SavedJob[];
  connections: Connections;
  clients: Person[];
};

export function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function plusDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, (day ?? 1) + days)).toISOString().slice(0, 10);
}

function priced(input: QuoteInput, settings: Settings): Quote {
  const result = priceQuote(input, settings);
  if (!result.ok) throw new Error(result.error);
  return result.quote;
}

/** Noon in Nashville on a day relative to today. */
function stamp(today: string, days: number): string {
  return `${plusDays(today, days)}T18:00:00.000Z`;
}

/** The path a sample job took to get where it is, one stamped step per state. */
function history(today: string, steps: readonly [JobState, number][]): Transition[] {
  return steps.map(([state, days]) => ({ state, at: stamp(today, days) }));
}

/** Every state from lead up to this one, on the days given, oldest first. */
function walked(today: string, state: JobState, days: Partial<Record<JobState, number>>): Transition[] {
  const path = JOB_STATES.slice(0, JOB_STATES.indexOf(state) + 1).filter((step) => step !== "accepted" || days.accepted !== undefined);
  let last = -30;
  return history(
    today,
    path.map((step) => {
      last = days[step] ?? last;
      return [step, last] as [JobState, number];
    }),
  );
}

function job(
  id: string,
  clientId: string,
  name: string,
  phone: string,
  town: string,
  state: JobState,
  scheduledOn: string | null,
  quote: Quote,
  input: QuoteInput,
  today: string,
  days: Partial<Record<JobState, number>>,
  extra: {
    notes?: string;
    paidOn?: string | null;
    onCalendar?: boolean;
    startsAt?: string | null;
    endsAt?: string | null;
    assigneeId?: string | null;
  } = {},
): SavedJob {
  const transitions = walked(today, state, days);
  const sent = transitions.find((row) => row.state === "estimate_sent");
  const deposit = transitions.find((row) => row.state === "deposit_paid");
  return {
    id,
    clientId,
    clientName: name,
    phone,
    email: "",
    town,
    serviceName: serviceName(input.service),
    status: state,
    transitions,
    sentAt: sent?.at ?? null,
    depositOn: deposit ? deposit.at.slice(0, 10) : null,
    laborCents: quote.laborCents,
    materialsCents: quote.materialsCents,
    travelCents: quote.travelCents,
    totalCents: quote.totalCents,
    spoken: quote.spoken,
    lines: quote.lines,
    calendarNote: quote.calendarNote,
    scheduledOn,
    startsAt: extra.startsAt ?? null,
    endsAt: extra.endsAt ?? null,
    notes: extra.notes ?? "",
    laborDays: quote.laborDays,
    actualDays: null,
    onCalendar: extra.onCalendar === true,
    paidOn: extra.paidOn ?? null,
    assigneeId: extra.assigneeId ?? null,
    visit: {
      service: input.service,
      spaceIds: input.spaceIds,
      rooms: input.rooms,
      condition: input.condition,
    },
  };
}

export function demoShelf(today: string): DemoShelf {
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    serviceTowns: [...DEFAULT_SETTINGS.serviceTowns],
    materialCosts: { ...DEFAULT_SETTINGS.materialCosts },
  };
  const mayaInput: QuoteInput = {
    service: "reset",
    spaceIds: ["pantry"],
    rooms: 1,
    condition: "typical",
    materials: [],
    ownedCreditCents: 0,
    town: "Franklin",
  };
  const jordanInput: QuoteInput = {
    service: "reset",
    spaceIds: ["closet"],
    rooms: 1,
    condition: "packed",
    materials: [],
    ownedCreditCents: 0,
    town: "Nashville",
  };
  const maya = priced(mayaInput, settings);
  const jordan = priced(jordanInput, settings);
  const clients: Person[] = [
    {
      id: DEMO_MAYA,
      name: "Maya Ellis",
      phone: "615-555-0142",
      email: "",
      town: "Franklin",
      notes: "",
      source: "",
      reached: true,
    },
    {
      id: DEMO_JORDAN,
      name: "Jordan Hale",
      phone: "615-555-0188",
      email: "",
      town: "Nashville",
      notes: "",
      source: "friend",
      reached: true,
    },
    {
      id: DEMO_SAM,
      name: "Sam Reyes",
      phone: "615-555-0194",
      email: "",
      town: "Brentwood",
      notes: "I saw the pantry post. Can you come to Brentwood?",
      source: "instagram",
      reached: false,
    },
    {
      id: DEMO_AVERY,
      name: "Avery Quinn",
      phone: "615-555-0160",
      email: "",
      town: "Franklin",
      notes: "The pantry finally makes sense.",
      source: "friend",
      reached: true,
    },
    {
      id: DEMO_DREW,
      name: "Drew Patel",
      phone: "615-555-0177",
      email: "",
      town: "Nashville",
      notes: "Called about the garage. No day yet.",
      source: "",
      reached: false,
    },
    person(DEMO_CASEY, "Casey Nguyen", "615-555-0133", "Franklin", "friend", true, ""),
    person(DEMO_PRIYA, "Priya Shah", "615-555-0128", "Brentwood", "google", true, ""),
    person(DEMO_HELEN, "Helen Brooks", "615-555-0119", "Nashville", "friend", true, "The closet is easy to keep."),
    person(DEMO_NOAH, "Noah Kim", "615-555-0155", "Franklin", "instagram", true, "Walked the office."),
    person(DEMO_ROBIN, "Robin Blake", "615-555-0181", "Mount Juliet", "text", true, ""),
    person(DEMO_SASHA, "Sasha Ortiz", "615-555-0148", "Nolensville", "facebook", true, ""),
    person(DEMO_QUINN, "Quinn Harper", "615-555-0166", "Lebanon", "friend", true, ""),
  ];
  const averyInput: QuoteInput = {
    service: "reset",
    spaceIds: ["pantry"],
    rooms: 1,
    condition: "typical",
    materials: [],
    ownedCreditCents: 0,
    town: "Franklin",
  };
  const avery = priced(averyInput, settings);
  const finishedOn = plusDays(today, -18);
  return {
    settings,
    connections: { ...DEFAULT_CONNECTIONS },
    clients,
    jobs: [
      job(DEMO_MAYA_JOB, DEMO_MAYA, "Maya Ellis", "615-555-0142", "Franklin", "scheduled", plusDays(today, 2), maya, mayaInput, today, {
        lead: -12, estimate_drafted: -11, estimate_sent: -11, deposit_paid: -5, scheduled: -5,
      }, {
        startsAt: "09:00",
        endsAt: "17:00",
        assigneeId: CREW_HELPER,
      }),
      job(DEMO_JORDAN_JOB, DEMO_JORDAN, "Jordan Hale", "615-555-0188", "Nashville", "estimate_sent", null, jordan, jordanInput, today, {
        lead: -5, estimate_drafted: -4, estimate_sent: -4,
      }, {
        notes: "Estimated from a photo of the closet.",
      }),
      job(DEMO_AVERY_JOB, DEMO_AVERY, "Avery Quinn", "615-555-0160", "Franklin", "done", finishedOn, avery, averyInput, today, {
        lead: -40, estimate_drafted: -38, estimate_sent: -38, deposit_paid: -30, scheduled: -30, in_progress: -18, done: -18,
      }, {
        paidOn: finishedOn,
        onCalendar: true,
        startsAt: "10:00",
        endsAt: "14:00",
      }),
      job(DEMO_CASEY_JOB, DEMO_CASEY, "Casey Nguyen", "615-555-0133", "Franklin", "scheduled", plusDays(today, 9), priced(room("pantry", "typical", "Franklin"), settings), room("pantry", "typical", "Franklin"), today, {
        lead: -14, estimate_drafted: -13, estimate_sent: -13, deposit_paid: -8, scheduled: -8,
      }, {
        onCalendar: true,
        startsAt: "09:00",
        endsAt: "13:00",
        assigneeId: CREW_HELPER,
      }),
      job(DEMO_PRIYA_JOB, DEMO_PRIYA, "Priya Shah", "615-555-0128", "Brentwood", "estimate_sent", null, priced(room("kitchen", "no-system", "Brentwood"), settings), room("kitchen", "no-system", "Brentwood"), today, {
        lead: -10, estimate_drafted: -9, estimate_sent: -9,
      }),
      job(DEMO_HELEN_JOB, DEMO_HELEN, "Helen Brooks", "615-555-0119", "Nashville", "done", plusDays(today, -40), priced(room("closet", "typical", "Nashville"), settings), room("closet", "typical", "Nashville"), today, {
        lead: -60, estimate_drafted: -58, estimate_sent: -58, deposit_paid: -50, scheduled: -50, in_progress: -40, done: -40,
      }, {
        paidOn: plusDays(today, -40),
        onCalendar: true,
      }),
      job(DEMO_NOAH_JOB, DEMO_NOAH, "Noah Kim", "615-555-0155", "Franklin", "estimate_drafted", null, priced(room("office", "typical", "Franklin"), settings), room("office", "typical", "Franklin"), today, {
        lead: -3, estimate_drafted: -2,
      }, {
        notes: "Walked the office.",
      }),
      job(DEMO_ROBIN_JOB, DEMO_ROBIN, "Robin Blake", "615-555-0181", "Mount Juliet", "accepted", null, priced(room("garage", "packed", "Mount Juliet"), settings), room("garage", "packed", "Mount Juliet"), today, {
        lead: -8, estimate_drafted: -7, estimate_sent: -7, accepted: -2,
      }),
      job(DEMO_SASHA_JOB, DEMO_SASHA, "Sasha Ortiz", "615-555-0148", "Nolensville", "scheduled", plusDays(today, 11), priced(room("playroom", "typical", "Nolensville"), settings), room("playroom", "typical", "Nolensville"), today, {
        lead: -16, estimate_drafted: -15, estimate_sent: -15, deposit_paid: -10, scheduled: -10,
      }, {
        onCalendar: true,
        startsAt: "13:00",
        endsAt: "17:00",
      }),
      job(DEMO_QUINN_JOB, DEMO_QUINN, "Quinn Harper", "615-555-0166", "Lebanon", "estimate_sent", null, priced(room("linen", "typical", "Lebanon"), settings), room("linen", "typical", "Lebanon"), today, {
        lead: -2, estimate_drafted: -1, estimate_sent: -1,
      }),
    ],
  };
}

function person(id: string, name: string, phone: string, town: string, source: Person["source"], reached: boolean, notes: string): Person {
  return { id, name, phone, email: "", town, notes, source, reached };
}

function room(space: QuoteInput["spaceIds"][number], condition: QuoteInput["condition"], town: string): QuoteInput {
  return { service: "reset", spaceIds: [space], rooms: 1, condition, materials: [], ownedCreditCents: 0, town };
}

export function demoCrew(): CrewMember[] {
  return defaultCrew();
}

export function demoExpenses(today: string): Expense[] {
  return [{ id: DEMO_EXPENSE, date: plusDays(today, -18), memo: "Shelf bins", cents: 4800, category: "supplies" }];
}

export function demoMessages() {
  return [
    {
      id: "c3333333-3333-4333-8333-333333333301",
      clientId: DEMO_SAM,
      name: "Sam Reyes",
      kind: "text" as const,
      who: "them" as const,
      body: "I saw the pantry post. Can you come to Brentwood?",
      at: "2026-12-06T15:04:00.000Z",
    },
    {
      id: "e5555555-5555-4555-8555-555555555501",
      clientId: DEMO_DREW,
      name: "Drew Patel",
      kind: "call" as const,
      who: "them" as const,
      body: "Called about the garage. No day yet.",
      at: "2026-12-06T18:12:00.000Z",
    },
  ];
}

export function demoWaiting() {
  return [
    {
      id: "c3333333-3333-4333-8333-333333333302",
      clientId: DEMO_SAM,
      name: "Sam Reyes",
      kind: "text" as const,
      who: "them" as const,
      body: "Thursday after school is best.",
      at: "2026-12-07T14:05:00.000Z",
    },
    {
      id: "c3333333-3333-4333-8333-333333333303",
      clientId: DEMO_SAM,
      name: "Sam Reyes",
      kind: "text" as const,
      who: "them" as const,
      body: "Thursday at 4 works if you're free.",
      at: "2026-12-07T14:06:00.000Z",
    },
  ];
}

export function untouchedDemo(shelf: { jobs: { id: string }[]; clients: { id: string }[] }): boolean {
  const jobs = shelf.jobs.map((item) => item.id).sort();
  const clients = shelf.clients.map((item) => item.id).sort();
  return jobs.join() === [...ORIGINAL_JOBS].sort().join() && clients.join() === [...ORIGINAL_CLIENTS].sort().join();
}
