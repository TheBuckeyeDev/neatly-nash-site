// One person, and the work attached to them. The book stays on this phone.

import { clientFace, isBooked, isFinished, isQuote, ownJobs, type Stage } from "./jobstate";

export const LEAD_SOURCES = [
  { id: "text", name: "A text" },
  { id: "instagram", name: "Instagram" },
  { id: "facebook", name: "Facebook" },
  { id: "google", name: "Google" },
  { id: "friend", name: "A friend" },
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number]["id"];

export type Person = {
  id: string;
  name: string;
  phone: string;
  email: string;
  town: string;
  notes: string;
  source: LeadSource | "";
  reached: boolean;
};

export type ClientJob = {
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
  nudge?: boolean;
};

export type Account = {
  person: Person;
  jobs: ClientJob[];
  openCents: number;
  owedCents: number;
  stage: Stage;
  status: string;
  next: string;
  /** The job the row speaks for, when there is one. */
  jobId: string | null;
};

export function personKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function cleanPeople(value: unknown): Person[] {
  if (!Array.isArray(value)) return [];
  const people: Person[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const body = item as Record<string, unknown>;
    const name = text(body.name, 120);
    const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
    if (!id || name === "") continue;
    people.push({
      id,
      name,
      phone: text(body.phone, 40),
      email: text(body.email, 120),
      town: text(body.town, 80),
      notes: text(body.notes, 4000),
      source: cleanSource(body.source),
      reached: body.reached === true,
    });
  }
  return people.slice(0, 200);
}

export function ensurePeople(people: readonly Person[], jobs: readonly ClientJob[]): Person[] {
  const byId = new Map(people.map((person) => [person.id, { ...person }]));
  const byName = new Map<string, Person>();
  for (const person of byId.values()) {
    const key = personKey(person.name);
    if (key && !byName.has(key)) byName.set(key, person);
  }
  for (const job of jobs) {
    const key = personKey(job.clientName);
    if (!key) continue;
    const linked = job.clientId ? byId.get(job.clientId) : undefined;
    const named = byName.get(key);
    const found = linked ?? named;
    if (!found) {
      const person: Person = {
        id: crypto.randomUUID(),
        name: job.clientName.trim(),
        phone: job.phone.trim(),
        email: job.email.trim(),
        town: job.town.trim(),
        notes: "",
        source: "",
        reached: false,
      };
      byId.set(person.id, person);
      byName.set(key, person);
      continue;
    }
    if (!found.phone && job.phone.trim()) found.phone = job.phone.trim();
    if (!found.email && job.email.trim()) found.email = job.email.trim();
    if (!found.town && job.town.trim()) found.town = job.town.trim();
  }
  return [...byId.values()].slice(0, 200);
}

export function sourceLabel(source: string): string {
  if (source === "text") return "From a text";
  if (source === "instagram") return "From Instagram";
  if (source === "facebook") return "From Facebook";
  if (source === "google") return "From Google";
  if (source === "friend") return "From a friend";
  return "";
}

export function upsertPerson(
  people: readonly Person[],
  fields: {
    id?: string;
    name: string;
    phone?: string;
    email?: string;
    town?: string;
    notes?: string;
    source?: string;
    reached?: boolean;
  },
): { people: Person[]; person: Person } | { error: string } {
  const name = fields.name.trim();
  if (name === "") return { error: "Add a name first." };
  const next = people.map((person) => ({ ...person }));
  const key = personKey(name);
  const index = fields.id
    ? next.findIndex((person) => person.id === fields.id)
    : next.findIndex((person) => personKey(person.name) === key);
  if (index >= 0) {
    const current = next[index];
    if (!current) return { error: "That client isn't in the book." };
    const person: Person = {
      ...current,
      name,
      phone: fields.phone === undefined ? current.phone : fields.phone.trim(),
      email: fields.email === undefined ? current.email : fields.email.trim(),
      town: fields.town === undefined ? current.town : fields.town.trim(),
      notes: fields.notes === undefined ? current.notes : fields.notes.trim(),
      source: fields.source === undefined ? current.source : cleanSource(fields.source),
      reached: fields.reached === undefined ? current.reached : fields.reached,
    };
    next[index] = person;
    return { people: next, person };
  }
  const person: Person = {
    id: crypto.randomUUID(),
    name,
    phone: fields.phone?.trim() ?? "",
    email: fields.email?.trim() ?? "",
    town: fields.town?.trim() ?? "",
    notes: fields.notes?.trim() ?? "",
    source: cleanSource(fields.source),
    reached: fields.reached === true,
  };
  return { people: [person, ...next].slice(0, 200), person };
}

export function accounts(people: readonly Person[], jobs: readonly ClientJob[], today: string): Account[] {
  return people
    .map((person) => {
      const own = ownJobs(person, jobs);
      const openCents = own.filter((job) => isQuote(job) || isBooked(job)).reduce((sum, job) => sum + job.totalCents, 0);
      const owedCents = own.filter((job) => isFinished(job) && !job.paidOn).reduce((sum, job) => sum + job.totalCents, 0);
      const face = clientFace(person, own, today);
      return { person, jobs: own, openCents, owedCents, stage: face.stage, status: face.statusText, next: face.nextAction, jobId: face.job?.id ?? null };
    })
    .sort((a, b) => a.person.name.localeCompare(b.person.name));
}

function cleanSource(value: unknown): LeadSource | "" {
  return value === "text" || value === "instagram" || value === "facebook" || value === "google" || value === "friend" ? value : "";
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
