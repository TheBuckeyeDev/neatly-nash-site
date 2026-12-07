// A first open should already be a day she can run. These people stay until she writes her own book.

import { DEFAULT_CONNECTIONS, type Connections } from "./connections";
import type { Person } from "./clients";
import type { SavedJob } from "./book";
import { DEFAULT_SETTINGS, priceQuote, serviceName, type Quote, type QuoteInput, type Settings } from "./pricing";

export const DEMO_MAYA = "a1111111-1111-4111-8111-111111111111";
export const DEMO_MAYA_JOB = "a1111111-1111-4111-8111-111111111101";
export const DEMO_JORDAN = "b2222222-2222-4222-8222-222222222222";
export const DEMO_JORDAN_JOB = "b2222222-2222-4222-8222-222222222202";
export const DEMO_SAM = "c3333333-3333-4333-8333-333333333333";
export const DEMO_AVERY = "d4444444-4444-4444-8444-444444444444";
export const DEMO_AVERY_JOB = "d4444444-4444-4444-8444-444444444401";
export const DEMO_DREW = "e5555555-5555-4555-8555-555555555555";

const ORIGINAL_JOBS = [DEMO_MAYA_JOB, DEMO_JORDAN_JOB];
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

function job(
  id: string,
  clientId: string,
  name: string,
  phone: string,
  town: string,
  status: string,
  scheduledOn: string | null,
  quote: Quote,
  input: QuoteInput,
  extra: { notes?: string; paidOn?: string | null; onCalendar?: boolean; startsAt?: string | null; endsAt?: string | null } = {},
): SavedJob {
  return {
    id,
    clientId,
    clientName: name,
    phone,
    email: "",
    town,
    serviceName: serviceName(input.service),
    status,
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
    businessName: "Daybook",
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
      job(DEMO_MAYA_JOB, DEMO_MAYA, "Maya Ellis", "615-555-0142", "Franklin", "booked", plusDays(today, 2), maya, mayaInput, {
        startsAt: "09:00",
        endsAt: "17:00",
      }),
      job(DEMO_JORDAN_JOB, DEMO_JORDAN, "Jordan Hale", "615-555-0188", "Nashville", "quoted", null, jordan, jordanInput, {
        notes: "Estimated from a photo of the closet.",
      }),
      job(DEMO_AVERY_JOB, DEMO_AVERY, "Avery Quinn", "615-555-0160", "Franklin", "done", finishedOn, avery, averyInput, {
        paidOn: finishedOn,
        onCalendar: true,
        startsAt: "10:00",
        endsAt: "14:00",
      }),
    ],
  };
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
  ];
}

export function untouchedDemo(shelf: { jobs: { id: string }[]; clients: { id: string }[] }): boolean {
  const jobs = shelf.jobs.map((item) => item.id).sort();
  const clients = shelf.clients.map((item) => item.id).sort();
  return jobs.join() === [...ORIGINAL_JOBS].sort().join() && clients.join() === [...ORIGINAL_CLIENTS].sort().join();
}
