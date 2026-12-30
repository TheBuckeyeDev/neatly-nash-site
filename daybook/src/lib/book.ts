// The book an organizer carries. Rates, clients, and jobs stay on this phone.

import {
  CONDITIONS,
  SPACES,
  paceFor,
  parseQuoteInput,
  priceQuote,
  serviceName,
  isConditionId,
  isServiceId,
  isSpaceId,
  DEFAULT_SETTINGS,
  type ConditionId,
  type QuoteLine,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "./pricing";
import { cleanPeople, ensurePeople, upsertPerson, type Person } from "./clients";
import { cleanRepeat } from "./repeat";
import { DEFAULT_CONNECTIONS, cleanConnections, connectionProblem, type Connections } from "./connections";
import { CREW_OWNER, MAX_CREW, cleanCrew, stripShelfSecrets, type CrewMember } from "./crew";
import { cleanExpense, cleanExpenses, type Expense } from "./ledger";
import { billedCents, cleanRun, runFromMaterials, spentCents, type ProductRun } from "./run";
import { demoCrew, demoExpenses, demoMessages, demoShelf, demoWaiting, looksLikeSample, untouchedDemo, DEMO_SAM } from "./sample";
import { cleanDate, cleanPerson, cleanPhotoRelease, isJobStatus, parseSettings, type PhotoRelease } from "./records";
import { addTransition, canMove, cleanTransitions, stateFromLegacy, stateName, stateOf, type JobState, type Transition } from "./jobstate";
import { cleanClock, clocksInOrder } from "./when";
import { cleanDraft, cleanRequests, newRequest, type DraftRange, type Request, type RequestStatus } from "./capture";
import { FIRST_INVOICE, issueInvoiceNumber, numberInvoices } from "./invoice";
import {
  cleanUsername,
  looksLikeHash,
  looksLikeSalt,
  memberHasLogin,
  nameFromUsername,
  usernameProblem,
  DECOY_SALT,
  DEMO_ORGANIZER,
} from "./auth";
import { PRODUCT_NAME } from "./product";
import { cleanChecklist, type SpaceCheck } from "./install";
import { cleanPlan, type SpacePlan } from "./plan";
import { makeShareCode, mergeShelfJson, shelfCore, validShareCode } from "./share";

const STORAGE_KEY = "neatly-nash-daybook";

export type SavedJob = {
  id: string;
  clientName: string;
  phone: string;
  email: string;
  town: string;
  serviceName: string;
  status: string;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  spoken: string[];
  lines: QuoteLine[];
  calendarNote: string | null;
  scheduledOn: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  notes: string;
  laborDays?: number;
  actualDays?: number | null;
  visit?: Visit;
  /** Groups, labels, and bins for each space. */
  plan?: SpacePlan[];
  /** Install-day checks, one row per space. */
  checklist?: SpaceCheck[];
  /** When the first install check was tapped, so "how long" can come from the clock. */
  startedAt?: string | null;
  clientId?: string;
  onCalendar?: boolean;
  paidOn?: string | null;
  assigneeId?: string | null;
  depositOn?: string | null;
  sentAt?: string | null;
  nudgedAt?: string | null;
  run?: ProductRun;
  invoiceNo?: number | null;
  /** Every status change, oldest first. */
  transitions?: Transition[];
  photoRelease?: PhotoRelease;
  photoReleaseAt?: string | null;
  /** The signed range from their photos, kept beside the walkthrough price. */
  intakeRange?: DraftRange | null;
  /** The next visit for a repeating clean. Absent when the job does not repeat. */
  repeat?: "weekly" | "biweekly" | "monthly" | null;
};

export type Visit = {
  service: ServiceId;
  spaceIds: SpaceId[];
  rooms: number;
  condition: ConditionId;
  donate?: boolean;
  colorOrder?: boolean;
  organizers?: number;
};

export type FeedKind = "booking" | "text" | "call" | "estimate" | "invoice" | "review";

export type FeedItem = {
  id: string;
  kind: FeedKind;
  name: string;
  line: string;
  at: string;
  clientId: string;
  jobId: string;
};

const FEED_KINDS = new Set<FeedKind>(["booking", "text", "call", "estimate", "invoice", "review"]);

export type BookMessage = {
  id: string;
  clientId: string;
  name: string;
  kind: "text" | "call";
  who: "them" | "her";
  body: string;
  at: string;
};

type Shelf = {
  settings: Settings;
  jobs: SavedJob[];
  connections: Connections;
  clients: Person[];
  feed: FeedItem[];
  messages: BookMessage[];
  waiting: BookMessage[];
  posted: string[];
  crew: CrewMember[];
  expenses: Expense[];
  requests: Request[];
  signedIn: string | null;
  invoiceSeq: number;
  /** True while the book is the sample she was handed on first open. */
  sample: boolean;
  /** Read-only sample in this tab only. Nothing saves or sends. */
  peek?: boolean;
  /** The calendar day this peek session started, for a nightly reset. */
  peekDay?: string;
  /** The code another phone uses to open this same book. */
  shareCode: string | null;
  revised: number;
  savedAt: string;
  /** When each record was last changed, so a second phone can keep the newer one. */
  touches: Record<string, string>;
};

type Memory = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
};

let activeMemory: Memory | undefined;

/** When set, the book reads and writes this memory instead of localStorage (peek session). */
export function setBookMemory(memory: Memory | undefined): void {
  activeMemory = memory;
}

let nodeSession: Map<string, string> | undefined;

export function sessionBookMemory(): Memory {
  if (typeof sessionStorage !== "undefined") return sessionStorage;
  nodeSession ??= new Map<string, string>();
  const blank = nodeSession;
  return {
    getItem: (key) => blank.get(key) ?? null,
    setItem: (key, value) => {
      blank.set(key, value);
    },
    removeItem: (key) => {
      blank.delete(key);
    },
  };
}

function forget(memory: Memory, key: string): void {
  if (typeof memory.removeItem === "function") memory.removeItem(key);
}

export function clearSessionBook(): void {
  const session = sessionBookMemory();
  if (typeof session.removeItem === "function") session.removeItem(STORAGE_KEY);
  else if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(STORAGE_KEY);
  if (activeMemory === session) activeMemory = undefined;
}

function bookMemory(): Memory {
  return activeMemory ?? browserMemory();
}

export function openBook(memory: Memory = bookMemory()) {
  return {
    load(): Shelf {
      return read(memory);
    },
    memory(): Memory {
      return memory;
    },
    /** Opens the read-only sample in this tab. It does not touch the real book on the phone. */
    beginLookAround(today: string): Shelf {
      const session = sessionBookMemory();
      setBookMemory(session);
      write(
        session,
        {
          ...demoShelf(today),
          feed: [],
          messages: demoMessages(),
          waiting: demoWaiting(),
          posted: [],
          crew: demoCrew(),
          expenses: demoExpenses(today),
          requests: [],
          signedIn: CREW_OWNER,
          sample: true,
          peek: true,
          peekDay: today,
        },
        true,
      );
      return read(session);
    },
    leaveLookAround(): void {
      clearSessionBook();
    },
    /** A phone with no book yet can still plant a writable sample (tests and legacy). */
    ensureDemo(today: string): Shelf {
      if (memory.getItem(STORAGE_KEY)) return read(memory);
      write(
        memory,
        {
          ...demoShelf(today),
          feed: [],
          messages: demoMessages(),
          waiting: demoWaiting(),
          posted: [],
          crew: demoCrew(),
          expenses: demoExpenses(today),
          requests: [],
          signedIn: null,
          sample: true,
        },
        true,
      );
      return read(memory);
    },
    plantDemo(today: string): Shelf {
      if (!memory.getItem(STORAGE_KEY)) {
        write(memory, {
          ...demoShelf(today),
          feed: [],
          messages: demoMessages(),
          waiting: demoWaiting(),
          posted: [],
          crew: demoCrew(),
          expenses: demoExpenses(today),
          requests: [],
          signedIn: null,
          sample: true,
        });
        return read(memory);
      }
      const shelf = read(memory);
      if (untouchedDemo(shelf)) {
        const next = demoShelf(today);
        write(memory, {
          ...next,
          settings: shelf.settings,
          connections: shelf.connections,
          feed: shelf.feed,
          messages: shelf.messages.length > 0 ? shelf.messages : demoMessages(),
          waiting:
            shelf.waiting.length > 0 || shelf.messages.some((message) => message.body.includes("Thursday after school"))
              ? shelf.waiting
              : demoWaiting(),
          posted: shelf.posted,
          crew: shelf.crew.length > 0 ? shelf.crew : demoCrew(),
          expenses: shelf.expenses.length > 0 ? shelf.expenses : demoExpenses(today),
          requests: shelf.requests,
          signedIn: shelf.signedIn,
          sample: true,
        });
        return read(memory);
      }
      let planted = false;
      if (shelf.messages.length === 0 && shelf.clients.some((person) => person.id === DEMO_SAM)) {
        shelf.messages = demoMessages();
        planted = true;
      }
      if (
        shelf.waiting.length === 0 &&
        shelf.clients.some((person) => person.id === DEMO_SAM) &&
        !shelf.messages.some((message) => message.body.includes("Thursday after school"))
      ) {
        shelf.waiting = demoWaiting();
        planted = true;
      }
      if (planted) write(memory, shelf);
      return read(memory);
    },
    /** Opens a writable sample signed in as the public demo organizer. Empty phones and leftover samples get the seed. A real account stays. */
    openSeededDemo(today: string): Shelf | { error: string } {
      const existing = memory.getItem(STORAGE_KEY) ? read(memory) : null;
      const owner = existing?.crew.find((member) => member.role === "owner");
      if (existing && owner && memberHasLogin(owner) && !existing.sample) {
        if (
          owner.username === DEMO_ORGANIZER.username &&
          owner.passwordSalt === DEMO_ORGANIZER.passwordSalt &&
          owner.passwordHash === DEMO_ORGANIZER.passwordHash
        ) {
          existing.signedIn = owner.id;
          write(memory, existing);
          return read(memory);
        }
        return { error: "This phone already has an account. Log in with it." };
      }
      if (
        existing &&
        owner &&
        memberHasLogin(owner) &&
        owner.username === DEMO_ORGANIZER.username &&
        owner.passwordSalt === DEMO_ORGANIZER.passwordSalt &&
        owner.passwordHash === DEMO_ORGANIZER.passwordHash
      ) {
        existing.signedIn = owner.id;
        write(memory, existing);
        return read(memory);
      }
      write(
        memory,
        {
          ...demoShelf(today),
          feed: [],
          messages: demoMessages(),
          waiting: demoWaiting(),
          posted: [],
          crew: crewWithDemoLogin(),
          expenses: demoExpenses(today),
          requests: [],
          signedIn: CREW_OWNER,
          sample: true,
        },
        true,
      );
      return read(memory);
    },
    /** Clears the sample and opens her own empty book. Business name and day rate default until she sets them. */
    startOwn(value: {
      businessName?: unknown;
      dayRateCents?: unknown;
      username?: unknown;
      passwordSalt?: unknown;
      passwordHash?: unknown;
      code?: unknown;
    }): Shelf | { error: "name" | "rate" | "username" | "password" | "code"; message: string } {
      const businessName = cleanPerson(value.businessName, 80);
      const rate = Number(value.dayRateCents);
      const dayRateCents =
        Number.isInteger(rate) && rate >= 5000 && rate <= 1000000 ? rate : DEFAULT_SETTINGS.dayRateCents;
      const login = readLogin(value);
      if ("error" in login) return login;
      const code = typeof value.code === "string" ? value.code.trim() : "";
      if (code !== "" && !/^\d{4}$/.test(code)) return { error: "code", message: "Use 4 numbers." };
      const fresh = emptyShelf();
      write(memory, {
        ...fresh,
        settings: { ...fresh.settings, businessName, dayRateCents },
        crew: [
          {
            id: CREW_OWNER,
            name: nameFromUsername(login.username),
            role: "owner",
            username: login.username,
            passwordSalt: login.passwordSalt,
            passwordHash: login.passwordHash,
            ...(code ? { passcode: code } : {}),
          },
        ],
        signedIn: CREW_OWNER,
        sample: false,
      });
      return read(memory);
    },
    /** Adds a sign-in to a book that already has a business name, without clearing it. */
    setOrganizerLogin(value: { username?: unknown; passwordSalt?: unknown; passwordHash?: unknown }): Shelf | { error: "username" | "password"; message: string } {
      const login = readLogin(value);
      if ("error" in login) return login;
      const shelf = read(memory);
      const index = shelf.crew.findIndex((member) => member.role === "owner");
      const existing = shelf.crew[index];
      if (!existing) return { error: "username", message: "Add your username." };
      if (shelf.crew.some((member) => member.username === login.username && member.id !== existing.id)) {
        return { error: "username", message: "That username is already on the crew." };
      }
      shelf.crew[index] = {
        ...existing,
        username: login.username,
        passwordSalt: login.passwordSalt,
        passwordHash: login.passwordHash,
        name: existing.name === "You" ? nameFromUsername(login.username) : existing.name,
      };
      shelf.signedIn = existing.id;
      write(memory, shelf);
      return read(memory);
    },
    /** Sets a new phone lock without the old password. Anyone on this phone can do it. */
    resetOrganizerPassword(value: { passwordSalt: unknown; passwordHash: unknown }): Shelf | { error: "password"; message: string } {
      if (!looksLikeSalt(value.passwordSalt) || !looksLikeHash(value.passwordHash)) {
        return { error: "password", message: "Use 8 or more characters." };
      }
      const shelf = read(memory);
      const index = shelf.crew.findIndex((member) => member.role === "owner");
      const owner = shelf.crew[index];
      if (!owner) return { error: "password", message: "Open your book first." };
      shelf.crew[index] = {
        ...owner,
        passwordSalt: value.passwordSalt,
        passwordHash: value.passwordHash,
      };
      shelf.signedIn = owner.id;
      write(memory, shelf);
      return read(memory);
    },
    saveSettings(value: unknown): Settings | { error: string } {
      const parsed = parseSettings(value);
      if ("error" in parsed) return parsed;
      const shelf = read(memory);
      shelf.settings = parsed;
      write(memory, shelf);
      return parsed;
    },
    saveConnections(value: unknown): Connections | { error: string } {
      const problem = connectionProblem(value);
      if (problem) return { error: problem };
      const connections = cleanConnections(value);
      const shelf = read(memory);
      shelf.connections = connections;
      write(memory, shelf);
      return connections;
    },
    saveClient(value: unknown): { person: Person } | { error: string } {
      if (!value || typeof value !== "object") return { error: "The client was empty." };
      const record = value as Record<string, unknown>;
      const shelf = read(memory);
      const saved = upsertPerson(shelf.clients, {
        id: typeof record.id === "string" ? record.id : undefined,
        name: cleanPerson(record.name, 120),
        phone: record.phone === undefined ? undefined : cleanPerson(record.phone, 40),
        email: record.email === undefined ? undefined : cleanPerson(record.email, 120),
        town: record.town === undefined ? undefined : cleanPerson(record.town, 80),
        notes: record.notes === undefined ? undefined : cleanPerson(record.notes, 4000),
        source: record.source === undefined ? undefined : cleanPerson(record.source, 20),
        reached: record.reached === undefined ? undefined : record.reached === true,
      });
      if ("error" in saved) return saved;
      shelf.clients = saved.people;
      shelf.jobs = shelf.jobs.map((job) =>
        job.clientId === saved.person.id || (!job.clientId && job.clientName.trim().toLowerCase() === saved.person.name.trim().toLowerCase())
          ? {
              ...job,
              clientId: saved.person.id,
              clientName: saved.person.name,
              phone: saved.person.phone || job.phone,
              email: saved.person.email || job.email,
              town: saved.person.town || job.town,
            }
          : job,
      );
      write(memory, shelf);
      return { person: saved.person };
    },
    remember(value: unknown): { item: FeedItem } | { error: string } {
      if (!value || typeof value !== "object") return { error: "Nothing to keep." };
      const record = value as Record<string, unknown>;
      const kind = record.kind;
      if (typeof kind !== "string" || !FEED_KINDS.has(kind as FeedKind)) return { error: "That isn't something Home tracks." };
      const name = cleanPerson(record.name, 120);
      const line = cleanPerson(record.line, 280);
      if (name === "" || line === "") return { error: "Add a name first." };
      const shelf = read(memory);
      const item: FeedItem = {
        id: crypto.randomUUID(),
        kind: kind as FeedKind,
        name,
        line,
        at: new Date().toISOString(),
        clientId: typeof record.clientId === "string" ? record.clientId : "",
        jobId: typeof record.jobId === "string" ? record.jobId : "",
      };
      shelf.feed = [item, ...shelf.feed].slice(0, 40);
      write(memory, shelf);
      return { item };
    },
    appendMessage(value: unknown): { message: BookMessage } | { error: string } {
      if (!value || typeof value !== "object") return { error: "Nothing to keep." };
      const record = value as Record<string, unknown>;
      const name = cleanPerson(record.name, 120);
      const body = cleanPerson(record.body, 2000);
      const kind = record.kind === "call" ? "call" : record.kind === "text" ? "text" : "";
      const who = record.who === "her" ? "her" : record.who === "them" ? "them" : "";
      if (name === "" || body === "" || kind === "" || who === "") return { error: "Add a name first." };
      const shelf = read(memory);
      const message: BookMessage = {
        id: crypto.randomUUID(),
        clientId: typeof record.clientId === "string" ? record.clientId : "",
        name,
        kind,
        who,
        body,
        at: new Date().toISOString(),
      };
      shelf.messages = [...shelf.messages, message].slice(-200);
      write(memory, shelf);
      return { message };
    },
    enqueue(value: unknown): { message: BookMessage } | { error: string } {
      const saved = readMessage(value);
      if ("error" in saved) return saved;
      const shelf = read(memory);
      shelf.waiting = [...shelf.waiting, saved.message].slice(-40);
      write(memory, shelf);
      return { message: saved.message };
    },
    deliver(): { message: BookMessage } | { error: string } {
      const shelf = read(memory);
      const next = shelf.waiting[0];
      if (!next) return { error: "No new texts." };
      const message = { ...next, at: new Date().toISOString() };
      shelf.waiting = shelf.waiting.slice(1);
      shelf.messages = [...shelf.messages, message].slice(-200);
      write(memory, shelf);
      return { message };
    },
    markPosted(title: string): { posted: string[] } | { error: string } {
      const name = title.trim();
      if (name === "") return { error: "Nothing to post." };
      const shelf = read(memory);
      shelf.posted = shelf.posted.includes(name) ? shelf.posted : [...shelf.posted, name].slice(-20);
      write(memory, shelf);
      return { posted: shelf.posted };
    },
    saveJob(body: unknown, replaceId?: string | null): { job: SavedJob } | { error: string } {
      if (!body || typeof body !== "object") return { error: "The job was empty." };
      const record = body as Record<string, unknown>;
      const clientName = cleanPerson(record.clientName, 120);
      if (clientName === "") return { error: "Add the client's name before saving." };
      const phone = cleanPerson(record.phone, 40);
      const email = cleanPerson(record.email, 120);
      const notes = cleanPerson(record.notes, 4000);
      const scheduled = cleanDate(record.scheduledOn);
      if (scheduled && typeof scheduled === "object") return scheduled;
      const startsAt = cleanClock(record.startsAt);
      if (startsAt && typeof startsAt === "object") return startsAt;
      const endsAt = cleanClock(record.endsAt);
      if (endsAt && typeof endsAt === "object") return endsAt;
      const order = clocksInOrder(startsAt, endsAt);
      if (order) return order;

      const input = parseQuoteInput(record.input);
      if ("error" in input) return input;
      const shelf = read(memory);
      const priced = priceQuote(input, shelf.settings, paceFor(input, shelf.jobs));
      if (!priced.ok) return { error: priced.error };

      const quote = priced.quote;
      const previous =
        replaceId && /^[0-9a-f-]{36}$/i.test(replaceId)
          ? shelf.jobs.find((job) => job.id === replaceId && ["lead", "estimate_drafted", "estimate_sent", "accepted"].includes(stateOf(job)))
          : undefined;
      const was = previous ? stateOf(previous) : null;
      const state: JobState = was === "estimate_sent" || was === "accepted" ? was : "estimate_drafted";
      const run = keepRun(
        previous?.run,
        runFromMaterials(input.materials, input.ownedCreditCents, shelf.settings.binMarkupBps, quote.materialsCents),
      );
      const materialsCents = billedCents(run);
      const job: SavedJob = {
        id: previous?.id ?? crypto.randomUUID(),
        clientName,
        phone,
        email,
        town: input.town,
        serviceName: serviceName(input.service),
        status: state,
        transitions: addTransition(previous?.transitions, state, new Date().toISOString()),
        sentAt: previous?.sentAt ?? null,
        nudgedAt: previous?.nudgedAt ?? null,
        laborCents: quote.laborCents,
        materialsCents,
        travelCents: quote.travelCents,
        totalCents: quote.laborCents + materialsCents + quote.travelCents,
        spoken: quote.spoken,
        lines: quote.lines,
        calendarNote: quote.calendarNote,
        scheduledOn: scheduled,
        startsAt,
        endsAt,
        notes,
        laborDays: quote.laborDays,
        actualDays: previous?.actualDays ?? null,
        onCalendar: previous?.onCalendar === true,
        paidOn: previous?.paidOn ?? null,
        depositOn: previous?.depositOn ?? null,
        invoiceNo: previous?.invoiceNo ?? null,
        ...(previous?.plan ? { plan: previous.plan } : {}),
        visit: {
          service: input.service,
          spaceIds: input.spaceIds,
          rooms: input.rooms,
          condition: input.condition,
          ...(input.donate === true ? { donate: true } : {}),
          ...(input.colorOrder === true ? { colorOrder: true } : {}),
          ...(input.organizers && input.organizers > 1 ? { organizers: input.organizers } : {}),
        },
        run,
        ...(previous?.intakeRange ? { intakeRange: previous.intakeRange } : {}),
        ...(record.intakeRange !== undefined ? { intakeRange: cleanDraft(record.intakeRange) } : {}),
      };
      const linked = upsertPerson(shelf.clients, {
        id: previous?.clientId,
        name: clientName,
        phone,
        email,
        town: input.town,
      });
      if ("error" in linked) return linked;
      job.clientId = linked.person.id;
      shelf.clients = linked.people;
      shelf.jobs = [job, ...shelf.jobs.filter((item) => item.id !== job.id)].slice(0, 200);
      write(memory, shelf);
      return { job };
    },
    updateJob(id: string, body: unknown): { job: SavedJob } | { error: string } | null {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      if (!body || typeof body !== "object") return { error: "Nothing to update." };
      const shelf = read(memory);
      const index = shelf.jobs.findIndex((job) => job.id === id);
      const existing = shelf.jobs[index];
      if (!existing) return null;
      const record = body as Record<string, unknown>;
      if (record.status !== undefined && (typeof record.status !== "string" || !isJobStatus(record.status))) {
        return { error: `That status isn't one ${PRODUCT_NAME} uses.` };
      }
      const clientName = record.clientName === undefined ? existing.clientName : cleanPerson(record.clientName, 120);
      if (clientName === "") return { error: "The client still needs a name." };
      const phone = record.phone === undefined ? existing.phone : cleanPerson(record.phone, 40);
      const email = record.email === undefined ? existing.email : cleanPerson(record.email, 120);
      const notes = record.notes === undefined ? existing.notes : cleanPerson(record.notes, 4000);
      const scheduled = record.scheduledOn === undefined ? existing.scheduledOn : cleanDate(record.scheduledOn);
      if (scheduled && typeof scheduled === "object") return scheduled;
      const startsAt = record.startsAt === undefined ? existing.startsAt ?? null : cleanClock(record.startsAt);
      if (startsAt && typeof startsAt === "object") return startsAt;
      const endsAt = record.endsAt === undefined ? existing.endsAt ?? null : cleanClock(record.endsAt);
      if (endsAt && typeof endsAt === "object") return endsAt;
      const order = clocksInOrder(startsAt, endsAt);
      if (order) return order;
      const actual = record.actualDays === undefined ? existing.actualDays ?? null : cleanQuarterDays(record.actualDays);
      if (actual && typeof actual === "object") return actual;
      const paid = record.paidOn === undefined ? existing.paidOn ?? null : cleanDate(record.paidOn);
      if (paid && typeof paid === "object") return paid;
      const assigneeId = record.assigneeId === undefined ? existing.assigneeId ?? null : cleanMember(record.assigneeId);
      const depositOn = record.depositOn === undefined ? existing.depositOn ?? null : cleanDate(record.depositOn);
      if (depositOn && typeof depositOn === "object") return depositOn;
      const sentAt = record.sentAt === undefined ? existing.sentAt ?? null : cleanStamp(record.sentAt);
      const nudgedAt = record.nudgedAt === undefined ? existing.nudgedAt ?? null : cleanStamp(record.nudgedAt);
      const photoRelease = record.photoRelease === undefined ? existing.photoRelease : cleanPhotoRelease(record.photoRelease);
      const photoReleaseAt =
        record.photoReleaseAt === undefined ? existing.photoReleaseAt ?? null : cleanStamp(record.photoReleaseAt);
      const checklist = record.checklist === undefined ? existing.checklist : cleanChecklist(record.checklist);
      const startedAt = record.startedAt === undefined ? existing.startedAt ?? null : cleanStamp(record.startedAt);
      const moved = moveState(existing, typeof record.status === "string" ? record.status : null, { sentAt, depositOn, scheduledOn: scheduled });
      if ("error" in moved) return moved;
      const intakeRange =
        record.intakeRange === undefined ? existing.intakeRange ?? null : cleanDraft(record.intakeRange);
      const repeat = record.repeat === undefined ? existing.repeat ?? null : cleanRepeat(record.repeat);
      let laborCents = existing.laborCents;
      let totalCents = existing.totalCents;
      if (record.laborCents !== undefined || record.totalCents !== undefined) {
        const labor = record.laborCents !== undefined ? Number(record.laborCents) : existing.laborCents;
        const total = record.totalCents !== undefined ? Number(record.totalCents) : existing.totalCents;
        if (!Number.isInteger(labor) || labor < 0 || !Number.isInteger(total) || total < 0) {
          return { error: "That amount didn't save." };
        }
        laborCents = labor;
        totalCents = total;
      }
      const job: SavedJob = {
        ...existing,
        clientName,
        phone,
        email,
        notes,
        laborCents,
        totalCents,
        status: moved.state,
        transitions: moved.transitions,
        assigneeId,
        scheduledOn: scheduled,
        startsAt,
        endsAt,
        actualDays: actual,
        onCalendar: record.onCalendar === undefined ? existing.onCalendar === true : record.onCalendar === true,
        paidOn: paid,
        depositOn,
        sentAt,
        nudgedAt,
        photoRelease,
        photoReleaseAt,
        checklist,
        startedAt,
        intakeRange,
        ...(repeat ? { repeat } : {}),
      };
      if (!repeat) delete job.repeat;
      shelf.jobs[index] = job;
      const linked = upsertPerson(shelf.clients, {
        id: job.clientId,
        name: job.clientName,
        phone: job.phone,
        email: job.email,
        town: job.town,
      });
      if ("person" in linked) {
        job.clientId = linked.person.id;
        shelf.clients = linked.people;
        shelf.jobs[index] = job;
      }
      write(memory, shelf);
      return { job };
    },
    /** Numbers a done job when she sends the invoice. Until then it stays not invoiced. */
    issueInvoice(id: string): { job: SavedJob } | null {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const shelf = read(memory);
      const existing = shelf.jobs.find((job) => job.id === id);
      if (!existing) return null;
      const issued = issueInvoiceNumber(shelf.jobs, shelf.invoiceSeq ?? 0, id);
      write(memory, { ...shelf, jobs: issued.jobs, invoiceSeq: issued.seq });
      const job = issued.jobs.find((item) => item.id === id);
      return job ? { job } : null;
    },
    /** Share, backup, and server posts carry book data without phone locks. */
    exportJson(): string {
      return stripShelfSecrets(JSON.stringify(read(memory)));
    },
    importJson(raw: string): { jobs: number } | { error: string } {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw) as unknown;
      } catch {
        return { error: `That file isn't a ${PRODUCT_NAME} file.` };
      }
      if (!parsed || typeof parsed !== "object") return { error: `That file isn't a ${PRODUCT_NAME} file.` };
      const body = parsed as { settings?: unknown; jobs?: unknown; connections?: unknown; clients?: unknown };
      const settings = parseSettings(body.settings);
      if ("error" in settings) return settings;
      if (!Array.isArray(body.jobs)) return { error: "That file has no jobs." };
      const jobs = body.jobs.filter(isSavedJob).slice(0, 200);
      const existing = read(memory);
      const connections = body.connections === undefined ? existing.connections : cleanConnections(body.connections);
      const clients = ensurePeople(cleanPeople(body.clients), jobs);
      const feed = cleanFeed((body as { feed?: unknown }).feed);
      const messages = cleanMessages((body as { messages?: unknown }).messages);
      write(memory, {
        settings,
        jobs,
        connections,
        clients,
        feed,
        messages,
        waiting: cleanMessages((body as { waiting?: unknown }).waiting),
        posted: cleanPosted((body as { posted?: unknown }).posted),
        crew: cleanCrew((body as { crew?: unknown }).crew),
        expenses: cleanExpenses((body as { expenses?: unknown }).expenses),
        requests: cleanRequests((body as { requests?: unknown }).requests),
        signedIn: cleanMember((body as { signedIn?: unknown }).signedIn),
        invoiceSeq: Math.max(existing.invoiceSeq, cleanSeq((body as { invoiceSeq?: unknown }).invoiceSeq)),
        sample: false,
      });
      return { jobs: jobs.length };
    },
    deleteJob(id: string): boolean {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
      const shelf = read(memory);
      const next = shelf.jobs.filter((job) => job.id !== id);
      if (next.length === shelf.jobs.length) return false;
      shelf.jobs = next;
      write(memory, shelf);
      return true;
    },
    savePlan(id: string, value: unknown): { job: SavedJob } | { error: string } | null {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const plan = cleanPlan(value);
      if (!plan) return { error: "That plan didn't save." };
      const shelf = read(memory);
      const index = shelf.jobs.findIndex((job) => job.id === id);
      const existing = shelf.jobs[index];
      if (!existing) return null;
      let job: SavedJob = { ...existing, plan };
      const color = plan.some((space) => space.colorOrder === true);
      if (existing.visit && color !== (existing.visit.colorOrder === true)) {
        const repriced = repriceColor(existing, color, shelf);
        if (repriced) job = { ...repriced, plan };
      }
      shelf.jobs[index] = job;
      write(memory, shelf);
      return { job };
    },
    saveRun(id: string, value: unknown, today: string): { job: SavedJob } | { error: string } | null {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const run = cleanRun(value);
      if (!run) return { error: "That list didn't save." };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return { error: "The list needs today's date." };
      const shelf = read(memory);
      const index = shelf.jobs.findIndex((job) => job.id === id);
      const existing = shelf.jobs[index];
      if (!existing) return null;
      const spent = spentCents(run);
      const expenseId = run.expenseId ?? (spent > 0 ? crypto.randomUUID() : null);
      if (expenseId && spent > 0) {
        const kept = shelf.expenses.find((item) => item.id === expenseId);
        const expense: Expense = {
          id: expenseId,
          date: kept?.date ?? today,
          memo: `Materials, ${existing.clientName}`.slice(0, 80),
          cents: spent,
          category: "supplies",
        };
        shelf.expenses = [expense, ...shelf.expenses.filter((item) => item.id !== expenseId)].slice(0, 80);
      } else if (expenseId) {
        shelf.expenses = shelf.expenses.filter((item) => item.id !== expenseId);
      }
      const saved: ProductRun = { ...run, expenseId: spent > 0 ? expenseId : null };
      const materialsCents = billedCents(saved);
      const job: SavedJob = {
        ...existing,
        run: saved,
        materialsCents,
        totalCents: existing.laborCents + materialsCents + existing.travelCents,
      };
      shelf.jobs[index] = job;
      write(memory, shelf);
      return { job };
    },
    saveExpense(value: unknown): { expense: Expense } | { error: string } {
      const expense = cleanExpense(value);
      if ("error" in expense) return expense;
      const shelf = read(memory);
      shelf.expenses = [expense, ...shelf.expenses.filter((item) => item.id !== expense.id)].slice(0, 80);
      write(memory, shelf);
      return { expense };
    },
    /** A request is tied only when she confirmed the person, and only to someone in the book. */
    saveRequest(value: unknown): { request: Request } | { error: string } {
      const request = newRequest(value, crypto.randomUUID(), new Date().toISOString());
      if ("error" in request) return request;
      const shelf = read(memory);
      if (request.clientId && !shelf.clients.some((person) => person.id === request.clientId)) {
        return { error: "That client isn't in the book." };
      }
      if (request.jobId && !shelf.jobs.some((job) => job.id === request.jobId)) request.jobId = null;
      request.status = request.clientId ? "tied" : "captured";
      openLead(shelf, request);
      shelf.requests = [request, ...shelf.requests].slice(0, 100);
      write(memory, shelf);
      return { request };
    },
    updateRequest(
      id: string,
      patch: { clientId?: string | null; jobId?: string | null; status?: RequestStatus; rangeSignedAt?: string | null },
    ): { request: Request } | { error: string } | null {
      const shelf = read(memory);
      const index = shelf.requests.findIndex((item) => item.id === id);
      const existing = shelf.requests[index];
      if (!existing) return null;
      const clientId = patch.clientId === undefined ? existing.clientId : patch.clientId;
      if (clientId && !shelf.clients.some((person) => person.id === clientId)) return { error: "That client isn't in the book." };
      const jobId = patch.jobId === undefined ? existing.jobId : patch.jobId;
      if (jobId && !shelf.jobs.some((job) => job.id === jobId)) return { error: "That job isn't in the book." };
      let status = patch.status ?? (clientId ? (existing.status === "captured" ? "tied" : existing.status) : "captured");
      if (status !== "dropped" && status !== "captured" && !clientId) return { error: "Tie it to a client first." };
      const estimated = shelf.jobs.some((job) => job.id === jobId && job.status !== "lead");
      if (status === "priced" && !estimated) return { error: "Save the estimate first." };
      if (status === "captured" && clientId) status = "tied";
      const rangeSignedAt = patch.rangeSignedAt === undefined ? existing.rangeSignedAt ?? null : patch.rangeSignedAt;
      const request: Request = { ...existing, clientId, jobId, status, rangeSignedAt };
      const lead = shelf.jobs.find((job) => job.id === existing.jobId && job.status === "lead");
      if (lead && (status === "dropped" || jobId !== lead.id || clientId !== existing.clientId)) {
        shelf.jobs = shelf.jobs.filter((job) => job.id !== lead.id);
        if (request.jobId === lead.id) request.jobId = null;
      }
      if (status === "tied") openLead(shelf, request);
      shelf.requests[index] = request;
      write(memory, shelf);
      return { request };
    },
    addHelper(value: {
      name: unknown;
      phone?: unknown;
      username?: unknown;
      passwordSalt?: unknown;
      passwordHash?: unknown;
      code?: unknown;
    }): { member: CrewMember } | { error: string } {
      const name = cleanPerson(value.name, 80);
      if (name === "") return { error: "Add their name." };
      const phone = cleanPerson(value.phone, 40);
      if (phone !== "" && phone.replace(/\D/g, "").length < 7) return { error: "That phone number looks short." };
      const shelf = read(memory);
      if (shelf.crew.length >= MAX_CREW) return { error: `The book holds ${MAX_CREW} people.` };
      const same = shelf.crew.find((member) => member.name.toLowerCase() === name.toLowerCase());
      if (same) return { error: `${same.name} is already on the crew.` };
      const wantsLogin =
        (typeof value.username === "string" && value.username.trim() !== "") ||
        typeof value.passwordSalt === "string" ||
        typeof value.passwordHash === "string";
      const login = wantsLogin ? readLogin(value) : null;
      if (login && "error" in login) return { error: login.message };
      if (login && "username" in login && shelf.crew.some((member) => member.username === login.username)) {
        return { error: "That username is already on the crew." };
      }
      const code = typeof value.code === "string" ? value.code.trim() : "";
      if (code !== "" && !/^\d{4}$/.test(code)) return { error: "Use 4 numbers for the code." };
      const member: CrewMember = {
        id: crypto.randomUUID(),
        name,
        role: "helper",
        ...(login && "username" in login
          ? { username: login.username, passwordSalt: login.passwordSalt, passwordHash: login.passwordHash }
          : {}),
        ...(phone ? { phone } : {}),
        ...(code ? { passcode: code } : {}),
      };
      shelf.crew = [...shelf.crew, member];
      write(memory, shelf);
      return { member };
    },
    setHelperLogin(
      memberId: string,
      value: { username?: unknown; passwordSalt?: unknown; passwordHash?: unknown },
    ): { member: CrewMember } | { error: string } {
      const login = readLogin(value);
      if ("error" in login) return { error: login.message };
      const shelf = read(memory);
      const index = shelf.crew.findIndex((member) => member.id === memberId && member.role === "helper");
      const existing = shelf.crew[index];
      if (!existing) return { error: "That person isn't on the crew." };
      if (shelf.crew.some((member) => member.username === login.username && member.id !== existing.id)) {
        return { error: "That username is already on the crew." };
      }
      const member: CrewMember = {
        ...existing,
        username: login.username,
        passwordSalt: login.passwordSalt,
        passwordHash: login.passwordHash,
      };
      shelf.crew[index] = member;
      write(memory, shelf);
      return { member };
    },
    setPasscode(memberId: string, code: string): { member: CrewMember } | { error: string } {
      const trimmed = code.trim();
      if (trimmed !== "" && !/^\d{4}$/.test(trimmed)) return { error: "Use 4 numbers for the code." };
      const shelf = read(memory);
      const index = shelf.crew.findIndex((member) => member.id === memberId);
      const existing = shelf.crew[index];
      if (!existing) return { error: "That person isn't on the crew." };
      const member: CrewMember = { ...existing };
      if (trimmed) member.passcode = trimmed;
      else delete member.passcode;
      shelf.crew[index] = member;
      write(memory, shelf);
      return { member };
    },
    signIn(memberId: string | null): Shelf {
      const shelf = read(memory);
      shelf.signedIn = memberId && shelf.crew.some((member) => member.id === memberId) ? memberId : null;
      write(memory, shelf);
      return shelf;
    },
    /** Wipes the book on this phone, including the organizer sign-in stored with it. */
    wipe(): void {
      forget(memory, STORAGE_KEY);
      if (memory.getItem(STORAGE_KEY) !== null) memory.setItem(STORAGE_KEY, "");
    },
    /** The salt for this username, or a stand-in so a miss still takes a hash. */
    saltFor(username: string): string {
      const name = cleanUsername(username);
      const member = read(memory).crew.find((person) => person.username === name);
      return member?.passwordSalt && looksLikeSalt(member.passwordSalt) ? member.passwordSalt : DECOY_SALT;
    },
    signInWith(username: string, passwordHash: string): Shelf | { error: string } {
      const shelf = read(memory);
      const name = cleanUsername(username);
      const member = shelf.crew.find((person) => person.username === name);
      if (!member?.passwordHash || !looksLikeHash(passwordHash) || member.passwordHash !== passwordHash) {
        return { error: "That username or password doesn't match." };
      }
      shelf.signedIn = member.id;
      write(memory, shelf);
      return read(memory);
    },
    /** Opens this phone after the server already checked the password. A different account already here stays put. */
    takeServerLogin(value: { username?: unknown; passwordSalt?: unknown; passwordHash?: unknown }): Shelf | { error: string } {
      const login = readLogin(value);
      if ("error" in login) return { error: login.message };
      const shelf = read(memory);
      const owner = shelf.crew.find((member) => member.role === "owner");
      if (owner && memberHasLogin(owner) && owner.username !== login.username) {
        return { error: "This phone already has an account. Log in with it." };
      }
      if (owner && owner.username === login.username && memberHasLogin(owner)) {
        const index = shelf.crew.findIndex((member) => member.id === owner.id);
        shelf.crew[index] = { ...owner, passwordSalt: login.passwordSalt, passwordHash: login.passwordHash };
        shelf.signedIn = owner.id;
        write(memory, shelf);
        return read(memory);
      }
      const empty = shelf.clients.length === 0 && shelf.jobs.length === 0;
      if (!owner || shelf.sample || empty) {
        const fresh = emptyShelf();
        write(memory, {
          ...fresh,
          settings: !shelf.sample && shelf.settings.businessName.trim() !== "" ? shelf.settings : fresh.settings,
          crew: [
            {
              id: CREW_OWNER,
              name: nameFromUsername(login.username),
              role: "owner",
              username: login.username,
              passwordSalt: login.passwordSalt,
              passwordHash: login.passwordHash,
            },
          ],
          signedIn: CREW_OWNER,
          sample: false,
        });
        return read(memory);
      }
      const index = shelf.crew.findIndex((member) => member.id === owner.id);
      shelf.crew[index] = {
        ...owner,
        username: login.username,
        passwordSalt: login.passwordSalt,
        passwordHash: login.passwordHash,
        name: owner.name === "You" ? nameFromUsername(login.username) : owner.name,
      };
      shelf.signedIn = owner.id;
      shelf.sample = false;
      write(memory, shelf);
      return read(memory);
    },
    /** Makes a code the first time, and keeps it after that. */
    beginShare(): string {
      const shelf = read(memory);
      if (!shelf.shareCode || !validShareCode(shelf.shareCode)) {
        shelf.shareCode = makeShareCode(crypto.getRandomValues(new Uint8Array(8)));
        write(memory, shelf);
      }
      return read(memory).shareCode ?? "";
    },
    /** Folds another phone's copy into this one. Who is signed in here stays. */
    applyRemote(raw: string): { changed: boolean } | { error: string } {
      const local = memory.getItem(STORAGE_KEY) ?? "";
      const merged = mergeShelfJson(local, raw);
      if (shelfCore(merged) === shelfCore(local)) return { changed: false };
      memory.setItem(STORAGE_KEY, merged);
      read(memory);
      return { changed: true };
    },
  };
}

/**
 * The one way a job changes status. A step she asked for has to follow from where the job is.
 * Facts she records move it too: a sent estimate, a deposit, a day picked or cleared.
 */
function moveState(
  existing: SavedJob,
  asked: string | null,
  facts: { sentAt: string | null; depositOn: string | null; scheduledOn: string | null },
): { state: JobState; transitions: Transition[] } | { error: string } {
  const from = stateOf(existing);
  const at = new Date().toISOString();
  let log = cleanTransitions(existing.transitions);
  if (asked !== null) {
    const to = stateFromLegacy({ ...existing, ...facts, status: asked });
    if (!canMove(from, to)) return { error: `${stateName(from)} can't go straight to ${stateName(to).toLowerCase()}.` };
    if (to === "scheduled" && !facts.scheduledOn) return { error: "Pick a date first." };
    return { state: to, transitions: to === from ? log : addTransition(log, to, at) };
  }
  let state = from;
  const step = (to: JobState) => {
    state = to;
    log = addTransition(log, to, at);
  };
  if (facts.sentAt && !existing.sentAt && (state === "lead" || state === "estimate_drafted")) step("estimate_sent");
  if (facts.depositOn && !existing.depositOn && ["lead", "estimate_drafted", "estimate_sent", "accepted"].includes(state)) step("deposit_paid");
  if (facts.scheduledOn && state === "deposit_paid") step("scheduled");
  if (!facts.scheduledOn && state === "scheduled") step("deposit_paid");
  return { state, transitions: log };
}

/** Color order is part of the same quote. Turning it on after a save runs priceQuote again. */
function repriceColor(existing: SavedJob, color: boolean, shelf: Shelf): SavedJob | null {
  const visit = existing.visit;
  if (!visit) return null;
  const input = parseQuoteInput({
    service: visit.service,
    spaceIds: visit.spaceIds,
    rooms: visit.rooms,
    condition: visit.condition,
    town: existing.town,
    materials: [],
    ownedCreditCents: 0,
    ...(visit.donate === true ? { donate: true } : {}),
    ...(color ? { colorOrder: true } : {}),
    ...(visit.organizers && visit.organizers > 1 ? { organizers: visit.organizers } : {}),
  });
  if ("error" in input) return null;
  const priced = priceQuote(input, shelf.settings, paceFor(input, shelf.jobs));
  if (!priced.ok) return null;
  const quote = priced.quote;
  const nextVisit = { ...visit };
  if (color) nextVisit.colorOrder = true;
  else delete nextVisit.colorOrder;
  return {
    ...existing,
    laborCents: quote.laborCents,
    laborDays: quote.laborDays,
    lines: quote.lines,
    spoken: quote.spoken,
    calendarNote: quote.calendarNote,
    travelCents: quote.travelCents,
    totalCents: quote.laborCents + existing.materialsCents + quote.travelCents,
    visit: nextVisit,
  };
}

function openLead(shelf: Shelf, request: Request): void {
  if (request.jobId || !request.clientId) return;
  const person = shelf.clients.find((item) => item.id === request.clientId);
  if (!person) return;
  const draft = request.draft;
  const job: SavedJob = {
    id: crypto.randomUUID(),
    clientId: person.id,
    clientName: person.name,
    phone: person.phone,
    email: person.email,
    town: person.town,
    serviceName: serviceName(draft?.service ?? "reset"),
    status: "lead",
    transitions: addTransition([], "lead", new Date().toISOString()),
    laborCents: 0,
    materialsCents: 0,
    travelCents: 0,
    totalCents: 0,
    spoken: [],
    lines: [],
    calendarNote: null,
    scheduledOn: null,
    notes: request.body,
    invoiceNo: null,
    ...(draft
      ? { visit: { service: draft.service, spaceIds: draft.spaceIds, rooms: draft.rooms, condition: draft.condition } }
      : {}),
  };
  shelf.jobs = [job, ...shelf.jobs];
  request.jobId = job.id;
}

function browserMemory(): Memory {
  if (typeof localStorage === "undefined") {
    const blank = new Map<string, string>();
    return {
      getItem: (key) => blank.get(key) ?? null,
      setItem: (key, value) => {
        blank.set(key, value);
      },
      removeItem: (key) => {
        blank.delete(key);
      },
    };
  }
  return localStorage;
}

function freshSettings(): Settings {
  return {
    ...DEFAULT_SETTINGS,
    serviceTowns: [...DEFAULT_SETTINGS.serviceTowns],
    materialCosts: { ...DEFAULT_SETTINGS.materialCosts },
  };
}

function read(memory: Memory): Shelf {
  const raw = memory.getItem(STORAGE_KEY);
  if (!raw) return emptyShelf();
  try {
    const parsed = JSON.parse(raw) as {
      settings?: unknown;
      jobs?: unknown;
      connections?: unknown;
      clients?: unknown;
      feed?: unknown;
      messages?: unknown;
      waiting?: unknown;
      posted?: unknown;
      crew?: unknown;
      expenses?: unknown;
      requests?: unknown;
      signedIn?: unknown;
      invoiceSeq?: unknown;
      sample?: unknown;
      peek?: unknown;
      peekDay?: unknown;
      shareCode?: unknown;
      revised?: unknown;
      savedAt?: unknown;
      touches?: unknown;
    };
    const settings = parseSettings(parsed.settings);
    const saved = Array.isArray(parsed.jobs) ? parsed.jobs.filter(isSavedJob).map(normalizeJob) : [];
    const numbered = numberInvoices(saved, cleanSeq(parsed.invoiceSeq));
    const jobs = numbered.jobs;
    const shelf: Shelf = {
      settings: "error" in settings ? freshSettings() : settings,
      jobs,
      connections: cleanConnections(parsed.connections),
      clients: ensurePeople(cleanPeople(parsed.clients), jobs),
      feed: cleanFeed(parsed.feed),
      messages: cleanMessages(parsed.messages),
      waiting: cleanMessages(parsed.waiting),
      posted: cleanPosted(parsed.posted),
      crew: cleanCrew(parsed.crew),
      expenses: cleanExpenses(parsed.expenses),
      requests: cleanRequests(parsed.requests),
      signedIn: cleanMember(parsed.signedIn),
      invoiceSeq: numbered.seq,
      sample: typeof parsed.sample === "boolean" ? parsed.sample : looksLikeSample(jobs),
      peek: parsed.peek === true,
      peekDay: typeof parsed.peekDay === "string" ? parsed.peekDay : undefined,
      shareCode: typeof parsed.shareCode === "string" && validShareCode(parsed.shareCode) ? parsed.shareCode : null,
      revised: typeof parsed.revised === "number" && parsed.revised > 0 ? Math.floor(parsed.revised) : 0,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
      touches: cleanTouches(parsed.touches),
    };
    if (numbered.changed) write(memory, shelf);
    return shelf;
  } catch {
    return emptyShelf();
  }
}

function crewWithDemoLogin(): CrewMember[] {
  return demoCrew().map((member) =>
    member.role === "owner"
      ? {
          ...member,
          name: nameFromUsername(DEMO_ORGANIZER.username),
          username: DEMO_ORGANIZER.username,
          passwordSalt: DEMO_ORGANIZER.passwordSalt,
          passwordHash: DEMO_ORGANIZER.passwordHash,
        }
      : member,
  );
}

function emptyShelf(): Shelf {
  return {
    settings: freshSettings(),
    jobs: [],
    connections: { ...DEFAULT_CONNECTIONS },
    clients: [],
    feed: [],
    messages: [],
    waiting: [],
    posted: [],
    crew: cleanCrew(undefined),
    expenses: [],
    requests: [],
    signedIn: null,
    invoiceSeq: FIRST_INVOICE,
    sample: false,
    shareCode: null,
    revised: 0,
    savedAt: "",
    touches: {},
  };
}

function readLogin(value: { username?: unknown; passwordSalt?: unknown; passwordHash?: unknown }): { username: string; passwordSalt: string; passwordHash: string } | { error: "username" | "password"; message: string } {
  const username = cleanUsername(value.username);
  const problem = usernameProblem(typeof value.username === "string" ? value.username : username);
  if (problem) return { error: "username", message: problem };
  if (!looksLikeSalt(value.passwordSalt) || !looksLikeHash(value.passwordHash)) {
    return { error: "password", message: "Use 8 or more characters." };
  }
  return { username, passwordSalt: value.passwordSalt, passwordHash: value.passwordHash };
}

function cleanSeq(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}

export function restorePeekIfFresh(today: string): boolean {
  const session = sessionBookMemory();
  const raw = session.getItem(STORAGE_KEY);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { peek?: unknown; peekDay?: unknown };
    if (parsed.peek !== true) {
      if (typeof session.removeItem === "function") session.removeItem(STORAGE_KEY);
      return false;
    }
    if (typeof parsed.peekDay !== "string" || parsed.peekDay !== today) {
      if (typeof session.removeItem === "function") session.removeItem(STORAGE_KEY);
      return false;
    }
    setBookMemory(session);
    return true;
  } catch {
    if (typeof session.removeItem === "function") session.removeItem(STORAGE_KEY);
    return false;
  }
}

function write(
  memory: Memory,
  shelf: Omit<Shelf, "invoiceSeq" | "sample" | "shareCode" | "revised" | "savedAt" | "touches"> & {
    invoiceSeq?: number;
    sample?: boolean;
    peek?: boolean;
    peekDay?: string;
    shareCode?: string | null;
    revised?: number;
    savedAt?: string;
    touches?: Record<string, string>;
  },
  force = false,
) {
  const previous = readStored(memory);
  if (previous?.peek && !force) return;
  const numbered = numberInvoices(shelf.jobs, shelf.invoiceSeq ?? 0);
  const now = new Date().toISOString();
  const touches = { ...(previous?.touches ?? {}), ...(shelf.touches ?? {}) };
  const before = new Map((previous?.jobs ?? []).map((job) => [job.id, JSON.stringify(job)]));
  for (const job of numbered.jobs) {
    if (before.get(job.id) !== JSON.stringify(job)) touches[job.id] = now;
  }
  const next = {
    ...shelf,
    jobs: numbered.jobs,
    invoiceSeq: numbered.seq,
    shareCode: shelf.shareCode ?? previous?.shareCode ?? null,
    touches,
    revised: previous?.revised ?? 0,
    savedAt: previous?.savedAt ?? "",
  };
  const same =
    previous !== null &&
    shelfCore(JSON.stringify({ ...next, signedIn: previous.signedIn })) === shelfCore(JSON.stringify({ ...previous, signedIn: previous.signedIn }));
  if (same && previous) {
    memory.setItem(STORAGE_KEY, JSON.stringify({ ...next, revised: previous.revised, savedAt: previous.savedAt, touches: previous.touches }));
    return;
  }
  memory.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...next, revised: (previous?.revised ?? 0) + 1, savedAt: now, touches }),
  );
}

function readStored(memory: Memory): (Shelf & { jobs: SavedJob[] }) | null {
  const raw = memory.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Shelf;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function cleanTouches(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const touches: Record<string, string> = {};
  for (const [id, at] of Object.entries(value as Record<string, unknown>)) {
    if (typeof at === "string" && at.length < 40) touches[id] = at;
  }
  return touches;
}

function cleanQuarterDays(value: unknown): number | null | { error: string } {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0.25 || number > 20) {
    return { error: "Enter how long it took, from a quarter day up to 20 days." };
  }
  return Math.round(number * 4) / 4;
}

export function matchesJob(job: SavedJob, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) return true;
  const spaces = (job.visit?.spaceIds ?? []).map((id) => SPACES.find((space) => space.id === id)?.name ?? id);
  const fullness = CONDITIONS.find((condition) => condition.id === job.visit?.condition)?.name ?? "";
  const hay = [job.clientName, job.town, job.serviceName, job.notes, fullness, ...spaces, ...job.spoken]
    .join(" ")
    .toLowerCase();
  return words.every((word) => hay.includes(word));
}

export function latestVisit(jobs: readonly SavedJob[], name: string, exceptId?: string | null): SavedJob | null {
  const wanted = name.trim().toLowerCase();
  if (wanted.length < 2) return null;
  return (
    jobs.find((job) => job.id !== exceptId && job.visit && job.clientName.trim().toLowerCase() === wanted) ?? null
  );
}

function normalizeJob(job: SavedJob): SavedJob {
  const visit = cleanVisit(job.visit);
  const clientId = typeof job.clientId === "string" && /^[0-9a-f-]{36}$/i.test(job.clientId) ? job.clientId : undefined;
  const onCalendar = job.onCalendar === true;
  const paidOn = typeof job.paidOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(job.paidOn) ? job.paidOn : null;
  const assigneeId = cleanMember(job.assigneeId);
  const depositOn = typeof job.depositOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(job.depositOn) ? job.depositOn : null;
  const sentAt = cleanStamp(job.sentAt);
  const nudgedAt = cleanStamp(job.nudgedAt);
  const run = cleanRun(job.run);
  const invoiceNo = typeof job.invoiceNo === "number" && Number.isInteger(job.invoiceNo) && job.invoiceNo > 0 ? job.invoiceNo : null;
  const plan = cleanPlan(job.plan);
  const checklist = cleanChecklist(job.checklist);
  const startedAt = cleanStamp(job.startedAt);
  const status = stateFromLegacy({ ...job, depositOn, sentAt });
  const transitions = cleanTransitions(job.transitions);
  const repeat = cleanRepeat(job.repeat);
  const rest: SavedJob = { ...job, status, transitions, visit, clientId, onCalendar, paidOn, assigneeId, depositOn, sentAt, nudgedAt, run, invoiceNo, plan, checklist, startedAt, ...(repeat ? { repeat } : {}) };
  if (!repeat) delete rest.repeat;
  if (!plan) delete rest.plan;
  if (!checklist) delete rest.checklist;
  if (!visit) delete rest.visit;
  if (!visit && !clientId) delete rest.clientId;
  if (!run) delete rest.run;
  return rest;
}

/** Saving the same estimate again keeps the run, so a list she already sent stays sent. */
function keepRun(previous: ProductRun | undefined, next: ProductRun): ProductRun {
  if (!previous) return next;
  const same =
    previous.ownedCreditCents === next.ownedCreditCents &&
    previous.items.length === next.items.length &&
    previous.items.every((item, index) => {
      const other = next.items[index];
      return other && item.id === other.id && item.qty === other.qty && item.unitCostCents === other.unitCostCents;
    });
  return same ? { ...previous, markupBps: next.markupBps, quotedCents: next.quotedCents } : next;
}

function cleanStamp(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) ? value : null;
}

function cleanMember(value: unknown): string | null {
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value) ? value : null;
}

function readMessage(value: unknown): { message: BookMessage } | { error: string } {
  if (!value || typeof value !== "object") return { error: "Nothing to keep." };
  const record = value as Record<string, unknown>;
  const name = cleanPerson(record.name, 120);
  const body = cleanPerson(record.body, 2000);
  const kind = record.kind === "call" ? "call" : record.kind === "text" ? "text" : "";
  const who = record.who === "her" ? "her" : record.who === "them" ? "them" : "";
  if (name === "" || body === "" || kind === "" || who === "") return { error: "Add a name first." };
  return {
    message: {
      id: crypto.randomUUID(),
      clientId: typeof record.clientId === "string" ? record.clientId : "",
      name,
      kind,
      who,
      body,
      at: new Date().toISOString(),
    },
  };
}

function cleanVisit(value: unknown): Visit | undefined {
  if (!value || typeof value !== "object") return undefined;
  const body = value as Record<string, unknown>;
  const service = typeof body.service === "string" ? body.service : "";
  const condition = typeof body.condition === "string" ? body.condition : "";
  if (!isServiceId(service) || !isConditionId(condition)) return undefined;
  const rooms = Number(body.rooms);
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > 20) return undefined;
  if (!Array.isArray(body.spaceIds) || !body.spaceIds.every((id) => typeof id === "string" && isSpaceId(id))) {
    return undefined;
  }
  const organizers = Number(body.organizers);
  return {
    service,
    condition,
    rooms,
    spaceIds: body.spaceIds,
    ...(body.donate === true ? { donate: true } : {}),
    ...(body.colorOrder === true ? { colorOrder: true } : {}),
    ...(Number.isInteger(organizers) && organizers > 1 && organizers <= 8 ? { organizers } : {}),
  };
}

function cleanFeed(value: unknown): FeedItem[] {
  if (!Array.isArray(value)) return [];
  const items: FeedItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const body = item as Record<string, unknown>;
    const kind = body.kind;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const line = typeof body.line === "string" ? body.line.trim() : "";
    const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
    if (!id || typeof kind !== "string" || !FEED_KINDS.has(kind as FeedKind) || name === "" || line === "") continue;
    items.push({
      id,
      kind: kind as FeedKind,
      name: name.slice(0, 120),
      line: line.slice(0, 280),
      at: typeof body.at === "string" ? body.at : "",
      clientId: typeof body.clientId === "string" ? body.clientId : "",
      jobId: typeof body.jobId === "string" ? body.jobId : "",
    });
  }
  return items.slice(0, 40);
}

function cleanPosted(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim().slice(0, 80)).slice(-20);
}

function cleanMessages(value: unknown): BookMessage[] {
  if (!Array.isArray(value)) return [];
  const messages: BookMessage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const body = item as Record<string, unknown>;
    const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const text = typeof body.body === "string" ? body.body.trim() : "";
    const kind = body.kind === "call" || body.kind === "text" ? body.kind : "";
    const who = body.who === "her" || body.who === "them" ? body.who : "";
    if (!id || name === "" || text === "" || kind === "" || who === "") continue;
    messages.push({
      id,
      clientId: typeof body.clientId === "string" ? body.clientId : "",
      name: name.slice(0, 120),
      kind,
      who,
      body: text.slice(0, 2000),
      at: typeof body.at === "string" ? body.at : "",
    });
  }
  return messages.slice(-200);
}

function isSavedJob(value: unknown): value is SavedJob {
  if (!value || typeof value !== "object") return false;
  const job = value as Record<string, unknown>;
  return (
    typeof job.id === "string" &&
    typeof job.clientName === "string" &&
    typeof job.serviceName === "string" &&
    typeof job.status === "string" &&
    typeof job.laborCents === "number" &&
    Array.isArray(job.spoken)
  );
}
