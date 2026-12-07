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
    notes: "",
    laborDays: quote.laborDays,
    actualDays: null,
    onCalendar: false,
    paidOn: null,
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
      notes: "Asked about a pantry on Instagram.",
      source: "instagram",
      reached: false,
    },
  ];
  return {
    settings,
    connections: { ...DEFAULT_CONNECTIONS },
    clients,
    jobs: [
      job(DEMO_MAYA_JOB, DEMO_MAYA, "Maya Ellis", "615-555-0142", "Franklin", "booked", plusDays(today, 2), maya, mayaInput),
      job(DEMO_JORDAN_JOB, DEMO_JORDAN, "Jordan Hale", "615-555-0188", "Nashville", "quoted", null, jordan, jordanInput),
    ],
  };
}
