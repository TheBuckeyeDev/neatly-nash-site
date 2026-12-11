"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Tabs, type Section } from "./tabs";
import { latestVisit, matchesJob, openBook, type BookMessage, type FeedItem, type FeedKind, type Visit } from "../lib/book";
import { PRODUCT_NAME } from "../lib/product";
import { LEAD_SOURCES, accounts, sourceLabel, type Person } from "../lib/clients";
import {
  BIN_AMAZON,
  BIN_STORE,
  CLIENT_TOOLS,
  PAY_TOOLS,
  booksCsv,
  booksMailto,
  calendarHome,
  callUrl,
  clientBrief,
  clientHome,
  deskPicture,
  googleCalendarUrl,
  payInstruction,
  paymentUrl,
  spokenDate,
  supplyLinks,
  suppliesFromLines,
  type Connections,
} from "../lib/connections";
import { nextVisitAfter, nothingToday, planDay, todayStops, type DayAction, type DayCard } from "../lib/day";
import { jobFace } from "../lib/jobstate";
import type { HomeNext } from "../lib/home";
import { InvoiceScreen, MonthScreen, PostsScreen, ReviewsScreen, ThreadScreen } from "./desk";
import { LedgerScreen } from "./ledger";
import { TeamScreen } from "./team";
import { PlanPanel } from "./plan";
import { InstallList } from "./checklist";
import { INSTALL_STEPS, checklistFor, elapsedDays, toggleStep, withAfter, withBefore, type InstallStep, type SpaceCheck } from "../lib/install";
import { networkOutbox } from "../lib/outbox";
import { HelperScreen, visitWhen as helperWhen } from "./helper";
import { EstimateScreen } from "./estimate";
import { BankRow } from "./bank";
import type { DepositMatch } from "../lib/bank";
import { PayAccountRow, PayAccountsProvider, PayButton, canAsk, usePayAccounts, type PayAsk } from "./pay";
import { ToolList, useToolStatus } from "./tools";
import { LATER_SECTIONS, LEAD_SECTIONS, connectBanner } from "../lib/tools";
import { daysOut, depositCents, nudgeText, withNudges } from "../lib/estimate";
import { followLabel, followText, nextFollowUp, planFollowUps, type FollowKind, type FollowUp } from "../lib/followups";
import { ProductRunPanel } from "./run";
import { DEMO_ORGANIZER, hashPassword, memberHasLogin, passwordProblem, sealPassword, usernameProblem } from "../lib/auth";
import { stripSharedShelf } from "../lib/share";
import { EMPTY } from "../lib/empty";
import { assignedTo, helperVisits, shortName, visitText, workflow, type CrewMember } from "../lib/crew";
import { taxCsv, type Expense } from "../lib/ledger";
import type { ProductRun } from "../lib/run";
import { DEMO_SAM } from "../lib/sample";
import { pipeline, type PipelineStage } from "../lib/pipeline";
import { deskPosts, revealPair } from "../lib/posts";
import { Answer, HomeScreen } from "./home";
import { LegalLinks, LegalScreen } from "./legal";
import { TuneUpCard } from "./tuneup";
import { clientBusinessName, icsForQuote, mailtoQuote, smsHello, smsQuote, textOnPhone, type Handoff } from "../lib/handoff";
import { CaptureScreen, DraftCard, type CaptureSave } from "./capture";
import { RANGE_LABEL, estimateFill, isOpen, rangeLine, rangePrice, rangeText, requestScope, spaceRanges, type Request } from "../lib/capture";
import { DEMO_JPEG, DEMO_PHOTO } from "../lib/demophoto";
import { openPhotos } from "../lib/photo";
import { spokenSpan } from "../lib/when";
import { framesFromVideo, shrinkPhoto } from "../lib/frames";
import { readSight, samplePixels, type SightSample } from "../lib/sight";
import {
  editLine,
  STARTING_TASKS,
  HOURS_PER_DAY,
  TASKS,
  dayRateFromHourly,
  daysLine,
  hourlyCents,
  keepHerTaps,
  scopeFromSight,
  scopeSentence,
  sightFill,
  startTasks,
  taskMaterials,
  tasksFromModel,
  tasksFromNote,
  tasksOn,
  toggleTask,
  type KeptTask,
  type TaskId,
  type Touched,
} from "../lib/scope";
import { demoShelf, utcToday } from "../lib/sample";
import { applyMaterialAdjust, findSource, readNote, type NoteFill } from "../lib/note";
import {
  CONDITIONS,
  DEFAULT_SETTINGS,
  MATERIALS,
  SERVICES,
  PACE_AFTER_JOBS,
  SPACES,
  bookedDays,
  clientPromise,
  defaultSpaces,
  formatDays,
  formatMoney,
  paceByKind,
  paceFor,
  paceFromJobs,
  paceKind,
  priceQuote,
  suggestMaterials,
  type ConditionId,
  type MaterialLine,
  type QuoteInput,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "../lib/pricing";
import { JOB_STATUSES } from "../lib/records";
import { longDate } from "../lib/tuneup";
import { bookTotals, extrasLine, owedCents, owedLine, priceLine, workCents } from "../lib/money";

export type Tab = "home" | "flat" | "people" | "desk";
type Face = "today" | "quote";
type Desk = "hub" | "book" | "connections" | "rates";
type Tool = "calendar" | "thread" | "invoice" | "reviews" | "posts" | "team" | "ledger" | "estimate" | "capture";
/** The cards after a job is done: how long it took, then the tune-up offer. They stay on the screen she marked it from. */
type AfterDone = { jobId: string; tab: Tab; desk: Desk; offer: boolean; naming: boolean };

type Job = {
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
  lines: { label: string; detail: string }[];
  calendarNote: string | null;
  scheduledOn: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  notes: string;
  laborDays?: number;
  actualDays?: number | null;
  clientId?: string;
  onCalendar?: boolean;
  paidOn?: string | null;
  assigneeId?: string | null;
  visit?: Visit;
  depositOn?: string | null;
  postOk?: boolean;
  sentAt?: string | null;
  nudgedAt?: string | null;
  nudge?: boolean;
  run?: ProductRun;
  checklist?: SpaceCheck[];
  startedAt?: string | null;
  transitions?: { state: string; at: string }[] | null;
  followUps?: FollowUp[];
};

type QuoteSteps = {
  onDeposit: (job: Job) => void;
  onNudge: (job: Job) => void;
  onEstimate: (job: Job) => void;
};

type Draft = {
  clientName: string;
  phone: string;
  email: string;
  town: string;
  scheduledOn: string;
  notes: string;
  service: ServiceId;
  spaceIds: SpaceId[];
  rooms: number;
  condition: ConditionId;
  materials: MaterialLine[];
  ownedCreditCents: number;
  tasks?: KeptTask[];
  colorOrder?: boolean;
  organizers?: number;
};

function roomNames(job: { visit?: { spaceIds: SpaceId[] } }): string[] {
  return (job.visit?.spaceIds ?? []).map((id) => SPACES.find((space) => space.id === id)?.name ?? "").filter(Boolean);
}

const FIRST_SPACES: SpaceId[] = ["pantry", "closet", "kids-closet", "playroom", "kitchen", "garage"];

const MESSY: Record<ConditionId, string> = {
  "kept-up": "Pretty neat",
  typical: "Normal",
  "no-system": "Messy",
  packed: "Stuffed",
};

const PLAIN_SERVICE: Record<ServiceId, string> = {
  reset: "A few rooms",
  "weekday-fix": "Before school",
  "whole-home": "The whole house",
  "move-in": "Moving in",
  dorm: "A dorm",
  "tune-up": "A short visit",
  virtual: "A video call",
  diy: "A written plan",
};

type SpeechListener = {
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
};

const starter: Draft = {
  clientName: "",
  phone: "",
  email: "",
  town: "",
  scheduledOn: "",
  notes: "",
  service: "reset",
  spaceIds: defaultSpaces("reset"),
  rooms: 6,
  condition: "typical",
  materials: suggestMaterials({ service: "reset", spaceIds: ["pantry"], rooms: 6 }, DEFAULT_SETTINGS),
  ownedCreditCents: 0,
  tasks: [...STARTING_TASKS],
};

export function Daybook({ initialTab = "home" }: { initialTab?: Tab }) {
  return (
    <PayAccountsProvider>
      <DaybookScreens initialTab={initialTab} />
    </PayAccountsProvider>
  );
}

function DaybookScreens({ initialTab }: { initialTab: Tab }) {
  const [seed] = useState(() => demoShelf(utcToday()));
  const [tab, setTab] = useState<Tab>(initialTab);
  const [face, setFace] = useState<Face>("today");
  const [modelOn, setModelOn] = useState(false);
  const [desk, setDesk] = useState<Desk>("hub");
  const [deskFrom, setDeskFrom] = useState<Desk>("hub");
  const [settings, setSettings] = useState<Settings>(seed.settings);
  const [connections, setConnections] = useState<Connections>(seed.connections);
  const [jobs, setJobs] = useState<Job[]>(seed.jobs);
  const [clients, setClients] = useState<Person[]>(seed.clients);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [messages, setMessages] = useState<BookMessage[]>([]);
  const [waiting, setWaiting] = useState<BookMessage[]>([]);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [captureFor, setCaptureFor] = useState<string | null>(null);
  const [pricingRequest, setPricingRequest] = useState<Request | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ text: string; undo?: () => void; key: number } | null>(null);
  const [helperDone, setHelperDone] = useState<string | null>(null);
  const [passed, setPassed] = useState<{ jobId: string; memberId: string; from: string | null } | null>(null);
  const [signedIn, setSignedIn] = useState<string | null>(null);
  const [sample, setSample] = useState(false);
  useEffect(() => {
    if (sample) openPhotos().seed(DEMO_PHOTO, DEMO_JPEG);
  }, [sample]);
  const [sampleNote, setSampleNote] = useState(true);
  const [legal, setLegal] = useState<null | "privacy" | "terms">(null);
  const [creating, setCreating] = useState(false);
  const [ready, setReady] = useState(false);
  const [posted, setPosted] = useState<string[]>([]);
  const [calling, setCalling] = useState<string | null>(null);
  const [callNote, setCallNote] = useState("");
  const [tool, setTool] = useState<Tool | null>(null);
  const [threadFor, setThreadFor] = useState<string | null>(null);
  const [invoiceFor, setInvoiceFor] = useState<string | null>(null);
  const [threadDraft, setThreadDraft] = useState("");
  const [pendingFollow, setPendingFollow] = useState<{ jobId: string; kind: FollowKind } | null>(null);
  const [openPerson, setOpenPerson] = useState<string | null>(null);
  const [addingClient, setAddingClient] = useState(false);
  const [draft, setDraft] = useState<Draft>(starter);
  const [banner, setBanner] = useState("");
  const [offline, setOffline] = useState(false);
  const [howLong, setHowLong] = useState<{ job: Job; days: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [fromPhoto, setFromPhoto] = useState(false);
  const [savedMark, setSavedMark] = useState("");
  const [openQuote, setOpenQuote] = useState<{ id: string; name: string } | null>(null);
  const [afterDone, setAfterDone] = useState<AfterDone | null>(null);
  const [materialsCustom, setMaterialsCustom] = useState(false);
  const [estimateFor, setEstimateFor] = useState<string | null>(null);
  const [photosFor, setPhotosFor] = useState<Record<string, string[]>>({});
  const holdSuggestion = useRef(false);
  const spaceKey = `${draft.service}|${draft.spaceIds.join(",")}|${draft.rooms}`;

  useEffect(() => {
    const mark = () => setOffline(true);
    const back = () => {
      setOffline(false);
      void networkOutbox.flush().then((count) => {
        if (count > 0) setBanner("Back online. Sent what was waiting.");
      });
    };
    window.addEventListener("offline", mark);
    window.addEventListener("sortlight-offline", mark);
    window.addEventListener("online", back);
    if (!navigator.onLine) setOffline(true);
    else {
      void networkOutbox.flush().then((count) => {
        if (count > 0) setBanner("Back online. Sent what was waiting.");
      });
    }
    const code = openBook().load().shareCode;
    if (code) {
      void fetch(`/api/share?code=${encodeURIComponent(code)}`)
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as { shelf?: string } | null;
          if (!response.ok || typeof body?.shelf !== "string") return;
          const applied = openBook().applyRemote(body.shelf);
          if ("changed" in applied && applied.changed) refreshBook();
        })
        .catch(() => undefined);
    }
    return () => {
      window.removeEventListener("offline", mark);
      window.removeEventListener("sortlight-offline", mark);
      window.removeEventListener("online", back);
    };
  }, []);

  useEffect(() => {
    if (!answer) return;
    const timer = window.setTimeout(() => setAnswer(null), 10_000);
    return () => window.clearTimeout(timer);
  }, [answer]);

  useEffect(() => {
    if (savedMark !== "" && quoteMark(draft) !== savedMark) setBanner("");
  }, [draft, savedMark]);

  useEffect(() => {
    const shelf = openBook().ensureDemo(utcToday());
    setSettings(shelf.settings);
    setConnections(shelf.connections);
    setJobs(shelf.jobs);
    setClients(shelf.clients);
    setFeed(shelf.feed);
    setMessages(shelf.messages);
    setWaiting(shelf.waiting);
    setPosted(shelf.posted);
    setCrew(shelf.crew);
    setExpenses(shelf.expenses);
    setRequests(shelf.requests);
    setSignedIn(shelf.signedIn);
    setSample(shelf.sample);
    setReady(true);
  }, []);

  useEffect(() => {
    let sentNew = false;
    const arrive = () => {
      const book = openBook();
      if (!book.load().sample) return;
      const saved = book.deliver();
      if ("error" in saved) {
        if (!sentNew) {
          sentNew = true;
          book.enqueue({
            clientId: DEMO_SAM,
            name: "Sam Reyes",
            kind: "text",
            who: "them",
            body: "I can be there Thursday at 4.",
          });
        }
        return;
      }
      book.remember({ kind: "text", name: saved.message.name, line: saved.message.body, clientId: saved.message.clientId });
      const shelf = book.load();
      setMessages(shelf.messages);
      setWaiting(shelf.waiting);
      setFeed(shelf.feed);
      setBanner(`${saved.message.name} texted. ${saved.message.body}`);
    };
    const first = window.setTimeout(arrive, 1200);
    const timer = window.setInterval(arrive, 3500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const back = connectBanner(window.location.search);
    if (!back) return;
    window.history.replaceState(null, "", window.location.pathname);
    setDeskFrom("hub");
    setTab("desk");
    setDesk("connections");
    setBanner(back);
  }, []);

  useEffect(() => {
    void fetch("/api/read", { headers: { accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { model?: boolean } | null) => setModelOn(Boolean(body?.model)))
      .catch(() => setModelOn(false));
  }, []);

  useEffect(() => {
    if (banner === "") return;
    const timer = window.setTimeout(() => setBanner(""), 6000);
    return () => window.clearTimeout(timer);
  }, [banner]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, face, tool, desk]);

  useEffect(() => {
    if (!afterDone) return;
    if (tab === afterDone.tab && (tab !== "desk" || desk === afterDone.desk)) return;
    if (afterDone.naming && tab === "desk" && desk === "rates") return;
    setAfterDone(null);
    setHowLong(null);
  }, [tab, desk, afterDone]);

  function openConnections() {
    setDeskFrom(desk);
    setTab("desk");
    setDesk("connections");
  }

  function openRates() {
    setTool(null);
    setDeskFrom(desk);
    setTab("desk");
    setDesk("rates");
  }

  function backDesk() {
    if (desk === "connections" && deskFrom === "book") {
      setDesk("book");
      return;
    }
    setDesk("hub");
  }

  function startFrom(job: Job) {
    if (!job.visit) return;
    holdSuggestion.current = true;
    setMaterialsCustom(false);
    const visit = job.visit;
    setDraft((current) => ({
      ...current,
      clientName: job.clientName,
      phone: job.phone,
      email: job.email,
      town: job.town,
      service: visit.service,
      spaceIds: visit.spaceIds.length > 0 ? visit.spaceIds : defaultSpaces(visit.service),
      rooms: visit.rooms,
      condition: visit.condition,
      tasks: visit.donate === true || job.status === "lead" ? [...STARTING_TASKS] : STARTING_TASKS.filter((task) => task !== "donate"),
      scheduledOn: "",
      notes: "",
      ownedCreditCents: 0,
    }));
    setOpenQuote(null);
    setSavedMark("");
    setBanner("");
    setTab("flat");
    setFace("quote");
  }

  function refreshBook() {
    const shelf = openBook().load();
    setSettings(shelf.settings);
    setConnections(shelf.connections);
    setJobs(shelf.jobs);
    setClients(shelf.clients);
    setFeed(shelf.feed);
    setMessages(shelf.messages);
    setWaiting(shelf.waiting);
    setPosted(shelf.posted);
    setCrew(shelf.crew);
    setExpenses(shelf.expenses);
    setRequests(shelf.requests);
    setSignedIn(shelf.signedIn);
    setSample(shelf.sample);
  }

  function startMyOwn() {
    setCreating(true);
    signAs(null);
  }

  function openOwnBook(
    fields: { businessName: string; dayRateCents: number; username: string; passwordSalt: string; passwordHash: string },
    fresh: boolean,
  ): { field: "name" | "rate" | "username" | "password"; message: string } | null {
    const opened = fresh ? openBook().startOwn(fields) : openBook().setOrganizerLogin(fields);
    if ("error" in opened) {
      const field = opened.error === "code" ? "password" : opened.error;
      return { field, message: opened.message };
    }
    setCreating(false);
    refreshBook();
    setTab("home");
    setTool(null);
    setFace("today");
    setBanner("");
    return null;
  }

  function openCapture(clientId: string | null) {
    setCaptureFor(clientId);
    setTool("capture");
  }

  function saveCapture(capture: CaptureSave) {
    const photos = openPhotos();
    const imageIds: string[] = [];
    for (const shot of capture.photos) {
      const kept = photos.keep(shot);
      if ("error" in kept) {
        photos.drop(imageIds);
        setBanner(kept.error);
        return;
      }
      imageIds.push(kept.id);
    }
    const { photos: _sent, ...fields } = capture;
    void _sent;
    const saved = openBook().saveRequest({ ...fields, imageIds });
    if ("error" in saved) {
      photos.drop(imageIds);
      setBanner(saved.error);
      return;
    }
    const person = clients.find((item) => item.id === saved.request.clientId);
    refreshBook();
    setTool(null);
    setCaptureFor(null);
    setTab("home");
    setBanner(
      person && saved.request.draft
        ? `${person.name.split(" ")[0]} is a new lead. About ${rangeLine(saved.request.draft)}, firm after the walkthrough.`
        : person
          ? `${person.name.split(" ")[0]} is a new lead.`
          : "Saved. Tie it to a client below.",
    );
  }

  function startFromRequest(request: Request) {
    const person = clients.find((item) => item.id === request.clientId);
    if (!person || !request.draft) {
      setBanner("Tie the photos to a client first.");
      return;
    }
    setTool(null);
    startFromFill(person, estimateFill(request));
    setDraft((current) => ({ ...current, notes: "Estimated from their photos.", tasks: requestScope(request).tasks }));
    setFromPhoto(true);
    setPricingRequest(request);
  }

  function helperMark(jobId: string, done: boolean) {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) return;
    const saved = openBook().updateJob(jobId, { status: done ? "done" : "booked" });
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That visit isn't in the book." : saved.error);
      return;
    }
    const name = crew.find((member) => member.id === signedIn)?.name ?? "The helper";
    if (done) remember("booking", job.clientName, `${name} marked the visit done.`, job.clientId ?? "", job.id);
    setHelperDone(done ? jobId : null);
    setBanner("");
    refreshBook();
  }

  function passJob(jobId: string, memberId: string) {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) return;
    const from = job.assigneeId ?? null;
    const saved = openBook().updateJob(jobId, { assigneeId: memberId });
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That visit isn't in the book." : saved.error);
      return;
    }
    setPassed({ jobId, memberId, from });
    setBanner("");
    refreshBook();
  }

  function undoPass() {
    if (!passed) return;
    openBook().updateJob(passed.jobId, { assigneeId: passed.from });
    setPassed(null);
    refreshBook();
  }

  /** A Lead row opens on its photos when there are some, else on a blank estimate for that client. */
  function openLead(id: string) {
    const request = requests.find((item) => item.id === id);
    if (request?.draft) {
      startFromRequest(request);
      return;
    }
    const job = jobs.find((item) => item.id === (request?.jobId ?? id));
    priceARoom(clients.find((person) => person.id === job?.clientId), true);
    if (request) setPricingRequest(request);
  }

  function draftStep(requestId: string, step: "start" | "text" | "drop" | { tie: string }) {
    const request = requests.find((item) => item.id === requestId);
    if (!request) return;
    if (step === "start") {
      startFromRequest(request);
      return;
    }
    if (step === "text") {
      const person = clients.find((item) => item.id === request.clientId);
      if (person && request.draft) textClient(person.id, rangeText(person.name, request.draft, rates));
      return;
    }
    const saved = openBook().updateRequest(requestId, step === "drop" ? { status: "dropped" } : { clientId: step.tie });
    if (saved && "error" in saved) setBanner(saved.error);
    else if (step === "drop") {
      const timer = window.setTimeout(() => void openPhotos().drop(request.imageIds), 12_000);
      answerWith("Dismissed. The photos go in a few seconds.", () => {
        window.clearTimeout(timer);
        openBook().updateRequest(requestId, { status: request.status, clientId: request.clientId });
        refreshBook();
      });
    }
    refreshBook();
  }

  function signAs(memberId: string | null) {
    const shelf = openBook().signIn(memberId);
    setSignedIn(shelf.signedIn);
    setTab("home");
    setTool(null);
    setFace("today");
  }

  function remember(kind: FeedKind, name: string, line: string, clientId = "", jobId = "") {
    openBook().remember({ kind, name, line, clientId, jobId });
  }

  function showClients() {
    refreshBook();
    setOpenPerson(null);
    setAddingClient(false);
    setTab("people");
  }

  function priceARoom(person?: Person, photos = false) {
    setFromPhoto(photos);
    setDraft({
      ...starter,
      clientName: person?.name ?? "",
      phone: person?.phone ?? "",
      email: person?.email ?? "",
      town: person?.town ?? "",
      spaceIds: [...starter.spaceIds],
      materials: starter.materials.map((line) => ({ ...line })),
    });
    setOpenQuote(null);
    setSavedMark("");
    setBanner("");
    setTab("flat");
    setFace("quote");
  }

  function sectionOn(id: Section) {
    return tab === id;
  }

  function pickSection(id: Section) {
    setTool(null);
    setBanner("");
    setAnswer(null);
    if (id === "home") showHome();
    else if (id === "desk") {
      setTab("desk");
      setDesk("hub");
    } else if (id === "people") showClients();
    else showToday();
  }

  function showHome() {
    setTool(null);
    setThreadFor(null);
    setInvoiceFor(null);
    setCalling(null);
    setTab("home");
    setFace("today");
  }

  function goBack() {
    if (tool === "thread" && threadFor) {
      setThreadFor(null);
      setThreadDraft("");
      setCalling(null);
      return;
    }
    if (tool === "invoice" && invoiceFor) {
      setInvoiceFor(null);
      return;
    }
    if (tool) {
      setTool(null);
      setCalling(null);
      return;
    }
    if (tab === "flat" && face === "quote") {
      if (fromPhoto) showHome();
      else showToday();
      return;
    }
    if (tab === "people" && (openPerson || addingClient)) {
      setOpenPerson(null);
      setAddingClient(false);
      return;
    }
    if (tab === "desk" && desk !== "hub") {
      backDesk();
      return;
    }
    showHome();
  }

  function openTool(place: Tool, id = "") {
    setTool(place);
    if (place === "thread") {
      setThreadFor(id || null);
      const person = clients.find((item) => item.id === id);
      if (person && threadDraft === "") setThreadDraft(`Hi ${person.name.split(" ")[0]}, I can help with that. What day works?`);
    }
    if (place === "invoice") setInvoiceFor(id || null);
    if (place !== "thread") setThreadDraft("");
  }

  function showToday() {
    setTab("flat");
    setFace("today");
  }

  function openEstimate(job: Job) {
    setEstimateFor(job.id);
    setTool("estimate");
  }

  function takeDeposit(job: Job) {
    const saved = openBook().updateJob(job.id, { depositOn: localToday() });
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    remember("estimate", job.clientName, `Deposit in, ${formatMoney(depositCents(job.totalCents))}.`, job.clientId ?? "", job.id);
    refreshBook();
    answerWith(`The deposit from ${job.clientName} is in. Pick a day.`, restore(job));
  }

  function recordBankMatch(match: DepositMatch) {
    const job = jobs.find((item) => item.id === match.jobId);
    if (!job) return;
    const change = match.kind === "deposit" ? { depositOn: match.deposit.date } : { paidOn: match.deposit.date };
    const saved = openBook().updateJob(job.id, change);
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    const what = match.kind === "deposit" ? "Deposit in" : "Paid";
    remember(match.kind === "deposit" ? "estimate" : "invoice", job.clientName, `${what}, ${formatMoney(match.deposit.cents)}, from the bank.`, job.clientId ?? "", job.id);
    refreshBook();
    setBanner(`${what} for ${job.clientName}, from the bank.`);
  }

  function sendNudge(job: Job) {
    const person = clients.find((item) => item.id === job.clientId || item.name === job.clientName);
    if (!person) {
      setBanner("Add them as a client first.");
      return;
    }
    const saved = openBook().updateJob(job.id, { nudgedAt: new Date().toISOString() });
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    textClient(person.id, nudgeText(job));
  }

  function markSent(job: Job) {
    if (job.sentAt) return;
    const saved = openBook().updateJob(job.id, { sentAt: new Date().toISOString() });
    if (saved && "job" in saved) refreshBook();
  }

  const steps: QuoteSteps = { onDeposit: takeDeposit, onNudge: sendNudge, onEstimate: openEstimate };

  function runStep(job: Job, action: DayAction) {
    const today = localToday();
    const when = job.scheduledOn || dayAfter(today);
    if (action === "price") {
      const request = requests.find((item) => item.jobId === job.id);
      return openLead(request?.id ?? job.id);
    }
    if (action === "book" && !job.depositOn) return takeDeposit(job);
    if (action === "text" && job.nudge) return sendNudge(job);
    if (action === "text") {
      const person = clients.find((item) => item.id === job.clientId || item.name === job.clientName);
      if (!person) {
        setBanner("Add them as a client first.");
        return;
      }
      textClient(person.id, `Hi ${person.name.split(" ")[0]}, I can help with that. What day works?`);
      return;
    }
    if (action === "mail") {
      setBanner(`The note to ${job.clientName} is ready.`);
      window.location.href = mailtoQuote(handoffOf(job));
      return;
    }
    if (action === "done") {
      setTool(null);
      setTab("flat");
      setFace("today");
      return;
    }
    const saved =
      action === "calendar"
        ? openBook().updateJob(job.id, { onCalendar: true })
        : action === "pay"
          ? openBook().updateJob(job.id, { paidOn: today })
          : action === "done"
            ? openBook().updateJob(job.id, { status: "done" })
            : openBook().updateJob(job.id, { status: "booked", scheduledOn: when });
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    if (action === "book") remember("booking", job.clientName, `Booked for ${spokenDate(saved.job.scheduledOn ?? when)}.`, job.clientId ?? "", job.id);
    else if (action === "done") remember("invoice", job.clientName, `Invoice open for ${formatMoney(job.totalCents)}.`, job.clientId ?? "", job.id);
    else if (action === "pay") remember("invoice", job.clientName, `Paid ${formatMoney(job.totalCents)}.`, job.clientId ?? "", job.id);
    refreshBook();
    if (action === "done") {
      answerWith(`${job.clientName} is done. The invoice is open.`, restore(job));
      jobFinished(saved.job);
    } else if (action === "pay") answerWith(`${job.clientName} paid. It's off your Home.`, restore(job));
    else if (action === "calendar") {
      answerWith(`The visit for ${job.clientName} is on the month.`, restore(job));
      setTool("calendar");
    } else answerWith(`${job.clientName} is booked for ${spokenDate(saved.job.scheduledOn ?? when)}.`, restore(job));
  }

  /** What Undo puts back: the fields a step can change, as they were before the tap. */
  function restore(job: Job): () => void {
    const before = {
      status: job.status,
      scheduledOn: job.scheduledOn,
      paidOn: job.paidOn ?? null,
      depositOn: job.depositOn ?? null,
      onCalendar: job.onCalendar === true,
      assigneeId: job.assigneeId ?? null,
    };
    return () => {
      openBook().updateJob(job.id, before);
      setHowLong(null);
      setAfterDone(null);
      refreshBook();
    };
  }

  function answerWith(text: string, undo?: () => void) {
    setBanner("");
    setAnswer({ text, undo, key: Date.now() });
  }

  function undoAnswer() {
    const undo = answer?.undo;
    if (!undo) return;
    undo();
    setAnswer({ text: "Undone. It's back the way it was.", key: Date.now() });
  }

  function jobFinished(job: Job) {
    askHowLong(job);
    setAfterDone({ jobId: job.id, tab, desk, offer: false, naming: false });
  }

  function offerTuneUp() {
    setHowLong(null);
    setAfterDone((current) => (current ? { ...current, offer: true } : null));
  }

  function nameForTuneUp() {
    setAfterDone((current) => (current ? { ...current, naming: true } : null));
    openRates();
  }

  function ratesSaved(saved: Settings) {
    setSettings(saved);
    if (!afterDone?.naming || clientBusinessName(saved.businessName) === "") return;
    setAfterDone({ ...afterDone, naming: false });
    setTab(afterDone.tab);
    setDesk(afterDone.desk);
  }

  function askHowLong(job: Job) {
    const clock = job.startedAt ? elapsedDays(job.startedAt, new Date().toISOString(), settings?.hoursPerDay ?? 8) : null;
    const days = typeof job.actualDays === "number" ? job.actualDays : clock ?? bookedDays(job, settings?.hoursPerDay ?? 8);
    setHowLong({ job, days });
  }

  function saveHowLong() {
    if (!howLong) return;
    const saved = openBook().updateJob(howLong.job.id, { actualDays: howLong.days });
    offerTuneUp();
    if (!saved || "error" in saved) {
      setBanner(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    refreshBook();
    const kind = saved.job.visit ? paceKind(saved.job.visit) : null;
    const learned = kind ? paceByKind(openBook().load().jobs).get(kind.kind) : undefined;
    const took = `${saved.job.clientName} took ${formatDays(howLong.days)}.`;
    if (!learned) setBanner(took);
    else if (learned.jobs >= PACE_AFTER_JOBS) setBanner(`${took} The next quote for ${learned.name} uses ${learned.factor}×.`);
    else {
      const left = PACE_AFTER_JOBS - learned.jobs;
      setBanner(`${took} After ${left} more, the quote for ${learned.name} learns your pace.`);
    }
  }

  function runNext(step: HomeNext) {
    if (step.jobId) {
      const job = dayJobs.find((item) => item.id === step.jobId) ?? jobs.find((item) => item.id === step.jobId);
      if (job) runStep(job, step.action);
      return;
    }
    if (!step.clientId) return;
    if (step.action === "price") {
      const person = clients.find((item) => item.id === step.clientId);
      const sent = requests.find((item) => isOpen(item) && item.draft && item.clientId === step.clientId);
      if (sent) startFromRequest(sent);
      else priceARoom(person);
      return;
    }
    callClient(step.clientId);
  }

  function textClient(clientId: string, body: string) {
    const person = clients.find((item) => item.id === clientId);
    if (!person || person.phone.trim() === "") {
      setBanner("Add a phone number first.");
      return;
    }
    const saved = openBook().saveClient({
      id: person.id,
      name: person.name,
      phone: person.phone,
      email: person.email,
      town: person.town,
      notes: person.notes,
      source: person.source,
      reached: true,
    });
    if ("error" in saved) {
      setBanner(saved.error);
      return;
    }
    refreshBook();
    setThreadFor(clientId);
    setThreadDraft(body);
    setSentTo(null);
    setTool("thread");
    setBanner("");
  }

  function callClient(clientId: string) {
    const person = clients.find((item) => item.id === clientId);
    if (!person || person.phone.trim() === "") {
      setBanner("Add a phone number first.");
      return;
    }
    setCalling(clientId);
    setCallNote("");
    setThreadFor(clientId);
    setTool("thread");
    setBanner(`On a call with ${person.name}.`);
  }

  function endCall(clientId: string, note: string) {
    const person = clients.find((item) => item.id === clientId);
    if (!person) return;
    const body = note.trim() || `Called ${person.name}.`;
    const saved = openBook().appendMessage({ clientId, name: person.name, kind: "call", who: "her", body });
    if ("error" in saved) {
      setBanner(saved.error);
      return;
    }
    openBook().saveClient({
      id: person.id,
      name: person.name,
      phone: person.phone,
      email: person.email,
      town: person.town,
      notes: person.notes,
      source: person.source,
      reached: true,
    });
    remember("call", person.name, body, clientId);
    setCalling(null);
    setCallNote("");
    refreshBook();
    setBanner(`The call with ${person.name} is in the thread.`);
  }

  function checkTexts() {
    const saved = openBook().deliver();
    if ("error" in saved) {
      setBanner(saved.error);
      return;
    }
    remember("text", saved.message.name, saved.message.body, saved.message.clientId);
    refreshBook();
    setThreadFor(saved.message.clientId);
    setThreadDraft("");
    setTool("thread");
    setBanner(`${saved.message.name} wrote.`);
  }

  function askReview() {
    const job = jobs.find((item) => (item.status === "booked" || item.status === "in_progress") && item.clientId);
    if (!job?.clientId) return;
    const person = clients.find((item) => item.id === job.clientId);
    if (!person) return;
    const revealed = job.checklist?.some((row) => row.afterId);
    const ask = revealed
      ? `Hi ${person.name.split(" ")[0]}, the after photo is with the before. If the visit helps, tell me in a line.`
      : `Hi ${person.name.split(" ")[0]}, if the visit helps, tell me in a line.`;
    const answer = "The visit helped. The room is easy to use now.";
    openBook().appendMessage({ clientId: person.id, name: person.name, kind: "text", who: "her", body: ask });
    openBook().appendMessage({ clientId: person.id, name: person.name, kind: "text", who: "them", body: answer });
    openBook().saveClient({
      id: person.id,
      name: person.name,
      phone: person.phone,
      email: person.email,
      town: person.town,
      notes: person.notes,
      source: person.source,
      reached: true,
    });
    remember("review", person.name, answer, person.id, job.id);
    refreshBook();
    setBanner(`${person.name} answered. The review is saved.`);
  }

  function postIt(title: string) {
    const saved = openBook().markPosted(title);
    if ("error" in saved) {
      setBanner(saved.error);
      return;
    }
    refreshBook();
    setBanner(`${title} is posted.`);
  }

  async function copyLine(line: string) {
    try {
      await navigator.clipboard.writeText(line);
      setBanner("Copied.");
    } catch {
      setBanner(line);
    }
  }

  const rates = settings ?? { ...DEFAULT_SETTINGS, materialCosts: { ...DEFAULT_SETTINGS.materialCosts } };
  const prior = latestVisit(jobs, draft.clientName, openQuote?.id ?? null);
  const offerPrior = prior && !sameVisit(draft, prior) ? prior : null;
  const input = useMemo(() => toInput(draft), [draft]);
  const pace = useMemo(() => paceFor(input, jobs), [input, jobs]);
  const priced = useMemo(() => priceQuote(input, rates, pace), [input, rates, pace]);
  const suggestion = useMemo(
    () =>
      taskMaterials(
        suggestMaterials({ service: draft.service, spaceIds: draft.spaceIds, rooms: draft.rooms }, rates),
        draft.tasks,
        rates,
      ),
    [draft.service, draft.spaceIds, draft.rooms, draft.tasks, rates],
  );

  useEffect(() => {
    if (holdSuggestion.current) {
      holdSuggestion.current = false;
      return;
    }
    setMaterialsCustom(false);
    setDraft((current) => ({ ...current, materials: suggestion }));
    // A new service or a new set of rooms gets a new list. A note can hold the list it just set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceKey]);

  useEffect(() => {
    if (materialsCustom) return;
    setDraft((current) => {
      if (JSON.stringify(current.materials) === JSON.stringify(suggestion)) return current;
      return { ...current, materials: suggestion };
    });
  }, [materialsCustom, suggestion]);

  async function saveQuote(notes?: string, photos: string[] = []) {
    if (!priced.ok) return;
    setSaving(true);
    setBanner("");
    try {
      const saved = openBook().saveJob(
        {
          clientName: draft.clientName,
          phone: draft.phone,
          email: draft.email,
          notes: notes ?? draft.notes,
          scheduledOn: draft.scheduledOn,
          input,
        },
        openQuote && openQuote.name.toLowerCase() === draft.clientName.trim().toLowerCase()
          ? openQuote.id
          : pricingRequest?.jobId ?? null,
      );
      if ("error" in saved) throw new Error(saved.error);
      const fromThem = pricingRequest && pricingRequest.clientId === saved.job.clientId ? pricingRequest : null;
      if (fromThem) openBook().updateRequest(fromThem.id, { status: "priced", jobId: saved.job.id });
      if (fromThem && photos.length === 0) {
        const kept = openPhotos();
        photos = fromThem.imageIds.map((id) => kept.get(id)).filter((url): url is string => Boolean(url));
      }
      setPricingRequest(null);
      remember(
        "estimate",
        saved.job.clientName,
        `${formatMoney(saved.job.totalCents)} for ${saved.job.serviceName}.`,
        saved.job.clientId ?? "",
        saved.job.id,
      );
      refreshBook();
      setOpenQuote({ id: saved.job.id, name: saved.job.clientName });
      setSavedMark(quoteMark(draft));
      setFace("today");
      setPhotosFor((current) => ({ ...current, [saved.job.id]: photos }));
      setEstimateFor(saved.job.id);
      setTool("estimate");
      setBanner(`Saved. Send ${saved.job.clientName} the estimate.`);
    } catch (error) {
      setBanner(error instanceof Error ? error.message : "The quote didn't save.");
    } finally {
      setSaving(false);
    }
  }

  function applyNote(fill: NoteFill) {
    setDraft((current) => {
      const next = { ...current };
      if (fill.clientName) next.clientName = fill.clientName;
      if (fill.town) next.town = fill.town;
      if (fill.phone) next.phone = fill.phone;
      if (fill.email) next.email = fill.email;
      if (fill.scheduledOn) next.scheduledOn = fill.scheduledOn;
      if (fill.condition) next.condition = fill.condition;
      if (fill.rooms) next.rooms = fill.rooms;
      if (fill.service) next.service = fill.service;
      if (fill.spaceIds && fill.spaceIds.length > 0) next.spaceIds = fill.spaceIds;
      else if (fill.spaceIds) next.spaceIds = [];
      else if (fill.service) next.spaceIds = defaultSpaces(fill.service);
      const keyChanged =
        next.service !== current.service ||
        next.spaceIds.join(",") !== current.spaceIds.join(",") ||
        next.rooms !== current.rooms;
      if (keyChanged) holdSuggestion.current = true;
      if (fill.skipMaterials || fill.materialQty || keyChanged) {
        next.materials = applyMaterialAdjust(
          suggestMaterials({ service: next.service, spaceIds: next.spaceIds, rooms: next.rooms }, rates),
          { skip: fill.skipMaterials, qty: fill.materialQty },
          rates,
        );
      }
      if (typeof fill.ownedCreditCents === "number") next.ownedCreditCents = fill.ownedCreditCents;
      return next;
    });
    setMaterialsCustom(Boolean(fill.skipMaterials || fill.materialQty));
  }

  async function takeLead(note: string) {
    const trimmed = note.trim();
    if (trimmed === "") {
      setBanner("Start with their name.");
      return;
    }
    let fill = readNote(trimmed, rates.serviceTowns);
    if (modelOn) {
      try {
        const result = await sendJson<{ fill: NoteFill }>("/api/read", { note: trimmed, towns: rates.serviceTowns });
        if (result.fill?.clientName || result.fill?.spaceIds?.length) fill = { ...fill, ...result.fill };
      } catch {
        // The sentence on this phone still works.
      }
    }
    if (!fill.clientName) {
      setBanner("Start with their name.");
      return;
    }
    const saved = openBook().saveClient({
      name: fill.clientName,
      phone: fill.phone ?? "",
      email: fill.email ?? "",
      town: fill.town ?? "",
      source: findSource(trimmed),
    });
    if ("error" in saved) {
      setBanner(saved.error);
      return;
    }
    refreshBook();
    if (fill.spaceIds?.length || fill.condition || fill.rooms || (fill.service && fill.service !== "reset")) {
      startFromFill(saved.person, fill);
      return;
    }
    setBanner(`Saved ${saved.person.name}. Call them.`);
  }

  function startFromFill(person: Person, fill: NoteFill) {
    const service = fill.service ?? "reset";
    const spaceIds = fill.spaceIds && fill.spaceIds.length > 0 ? fill.spaceIds : defaultSpaces(service);
    const rooms = fill.rooms ?? starter.rooms;
    holdSuggestion.current = true;
    setMaterialsCustom(Boolean(fill.skipMaterials || fill.materialQty));
    setDraft({
      ...starter,
      clientName: person.name,
      phone: person.phone || fill.phone || "",
      email: person.email || fill.email || "",
      town: person.town || fill.town || "",
      scheduledOn: fill.scheduledOn ?? "",
      notes: "",
      service,
      spaceIds: [...spaceIds],
      rooms,
      condition: fill.condition ?? "typical",
      materials: applyMaterialAdjust(
        suggestMaterials({ service, spaceIds, rooms }, rates),
        { skip: fill.skipMaterials, qty: fill.materialQty },
        rates,
      ),
      ownedCreditCents: fill.ownedCreditCents ?? 0,
    });
    setOpenQuote(null);
    setSavedMark("");
    setBanner("");
    setTab("flat");
    setFace("quote");
  }

  const tuneUpJob = afterDone?.offer ? jobs.find((job) => job.id === afterDone.jobId) ?? null : null;

  function sendTuneUp(job: Job, kind: "text" | "mail", body: string, on: string, cents: number) {
    const person = clients.find((item) => item.id === job.clientId || item.name === job.clientName);
    if (kind === "text" && person) openBook().appendMessage({ clientId: person.id, name: person.name, kind: "text", who: "her", body });
    remember("estimate", job.clientName, `Tune-up offered for ${longDate(on)}, ${formatMoney(cents)}.`, person?.id ?? job.clientId ?? "", job.id);
    refreshBook();
    setBanner(`The tune-up offer for ${job.clientName} is ready to send.`);
  }

  const ownerId = crew.find((member) => member.role === "owner")?.id ?? "";
  const mine = signedIn && signedIn !== ownerId ? jobs.filter((job) => assignedTo(job, crew) === signedIn) : jobs;
  const helperOf = (job: Job) => {
    const member = crew.find((item) => item.id === assignedTo(job, crew));
    return member && member.role === "helper" ? member.name.split(" ")[0] : undefined;
  };
  const dayJobs = withNudges(mine, messages, localToday()).map((job) => ({ ...job, helperName: helperOf(job) }));
  const estimateJob = jobs.find((job) => job.id === estimateFor) ?? null;
  const onJobs = (person: Person, list: Job[]) => list.some((job) => job.clientId === person.id || job.clientName === person.name);
  const visibleClients = !signedIn
    ? clients
    : signedIn === ownerId
      ? clients
      : clients.filter((person) => onJobs(person, mine));
  const board = workflow(jobs, crew);
  const who = crew.find((member) => member.id === signedIn);

  if (legal) {
    return (
      <main className="app gate">
        <LegalScreen kind={legal} onBack={() => setLegal(null)} />
      </main>
    );
  }

  const ownerAccount = crew.find((member) => member.role === "owner");
  const askBusiness = sample || rates.businessName.trim() === "";

  if (!signedIn) {
    return (
      <main className="app gate">
        {!ready ? (
          <div className="gate-screen">
            <Mark large />
            <p className="say">Opening the book.</p>
          </div>
        ) : memberHasLogin(ownerAccount) && !creating ? (
          <SignIn
            demo={
              ownerAccount?.username === DEMO_ORGANIZER.username
                ? { username: DEMO_ORGANIZER.username, password: DEMO_ORGANIZER.password }
                : null
            }
            onOwn={ownerAccount?.username === DEMO_ORGANIZER.username ? () => setCreating(true) : undefined}
            onSubmit={async (username, password) => {
              const problem = usernameProblem(username) ?? passwordProblem(password);
              if (problem) return problem;
              const hash = await hashPassword(password, openBook().saltFor(username));
              const signed = openBook().signInWith(username, hash);
              if ("error" in signed) return signed.error;
              setCreating(false);
              refreshBook();
              return null;
            }}
            onLegal={setLegal}
          />
        ) : (
          <FirstRun
            askBusiness={askBusiness}
            onBack={creating ? () => setCreating(false) : undefined}
            onOpen={openOwnBook}
            onJoin={async (code) => {
              try {
                const response = await fetch(`/api/share?code=${encodeURIComponent(code.trim().toUpperCase())}`);
                const body = (await response.json().catch(() => null)) as { shelf?: string; error?: string } | null;
                if (!response.ok || typeof body?.shelf !== "string") return body?.error ?? "No book is shared with that code.";
                const applied = openBook().applyRemote(body.shelf);
                if ("error" in applied) return applied.error;
                refreshBook();
                return null;
              } catch {
                return "Offline. Open the shared book when you're back.";
              }
            }}
            onLegal={setLegal}
          />
        )}
      </main>
    );
  }

  if (who?.role === "helper") {
    const owner = crew.find((member) => member.role === "owner")?.name;
    return (
      <main className="app">
        <header className="top">
          <Mark slim />
        </header>
        {offline ? <p className="offline-note">Offline. This will send when you're back.</p> : null}
        {banner ? <p className="banner">{banner}</p> : null}
        <HelperScreen
          name={who.name}
          owner={!owner || owner === "You" ? rates.businessName.trim() || "your organizer" : owner.split(" ")[0]}
          visits={helperVisits(
            jobs.map((job) => ({ ...job, rooms: roomNames(job) })),
            crew,
            who.id,
          )}
          justDone={helperDone}
          onDone={(id) => helperMark(id, true)}
          onUndo={(id) => helperMark(id, false)}
          onSwitch={() => signAs(null)}
          onLegal={setLegal}
        />
      </main>
    );
  }

  return (
    <main className="app">
      <header className="top">
        <button className="brand" type="button" onClick={showHome} aria-label={`${PRODUCT_NAME}, Neatly Nash, home`}>
          <Mark slim />
        </button>
        <Tabs on={sectionOn} onPick={pickSection} />
      </header>
      {sample && sampleNote ? (
        <p className="sample-ribbon">
          This is a sample book.{" "}
          <button className="text-btn" type="button" onClick={startMyOwn}>
            Start my own
          </button>
          <button className="text-btn" type="button" onClick={() => setSampleNote(false)}>
            Hide
          </button>
        </p>
      ) : null}

      {offline ? <p className="offline-note">Offline. This will send when you're back.</p> : null}
      {banner ? <p className="banner">{banner}</p> : null}
      {answer && !(tool === null && tab === "home") ? <Answer answer={answer} onUndo={undoAnswer} /> : null}
      {howLong && afterDone && !afterDone.naming ? (
        <HowLong
          job={howLong.job}
          days={howLong.days}
          onDays={(days) => setHowLong({ ...howLong, days })}
          onSave={saveHowLong}
          onSkip={offerTuneUp}
        />
      ) : null}
      {tuneUpJob && !howLong && !afterDone?.naming ? (
        <TuneUpCard
          key={tuneUpJob.id}
          job={tuneUpJob}
          settings={rates}
          today={localToday()}
          taken={jobs.filter((job) => (job.status === "booked" || job.status === "in_progress") && job.scheduledOn).map((job) => job.scheduledOn ?? "")}
          onAddName={nameForTuneUp}
          onSent={(kind, body, on, cents) => sendTuneUp(tuneUpJob, kind, body, on, cents)}
          onClose={() => setAfterDone(null)}
        />
      ) : null}

      {tool === "calendar" ? (
        <MonthScreen
          today={localToday()}
          jobs={jobs}
          onHome={showHome}
          onBack={goBack}
          onBook={(jobId, date, startsAt, endsAt) => {
            const job = jobs.find((item) => item.id === jobId);
            if (!job) return;
            const saved = openBook().updateJob(jobId, { status: "booked", scheduledOn: date, startsAt, endsAt });
            if (!saved || "error" in saved) {
              setBanner(!saved ? "That job isn't in the book." : saved.error);
              return;
            }
            const span = spokenSpan(startsAt, endsAt);
            remember("booking", job.clientName, `Booked for ${spokenDate(date)}${span ? `, ${span}` : ""}.`, job.clientId ?? "", job.id);
            refreshBook();
            setBanner(`${job.clientName} is booked for ${spokenDate(date)}${span ? `, ${span}` : ""}.`);
          }}
        />
      ) : null}
      {tool === "capture" ? (
        <CaptureScreen
          key={captureFor ?? "new"}
          people={visibleClients}
          jobs={jobs}
          settings={rates}
          modelOn={modelOn}
          presetClientId={captureFor}
          onSave={saveCapture}
          onBack={goBack}
          onHome={showHome}
        />
      ) : null}
      {tool === "thread" ? (
        <ThreadScreen
          people={clients}
          messages={messages}
          openId={threadFor}
          draft={threadDraft}
          onOpen={(clientId) => {
            setThreadFor(clientId || null);
            if (!clientId) {
              setThreadDraft("");
              setCalling(null);
            }
          }}
          onDraft={setThreadDraft}
          onSend={(clientId, body) => {
            const person = clients.find((item) => item.id === clientId);
            if (!person) return;
            const saved = openBook().appendMessage({ clientId, name: person.name, kind: "text", who: "her", body });
            if ("error" in saved) {
              setBanner(saved.error);
              return;
            }
            remember("text", person.name, body, clientId);
            if (pendingFollow) {
              const job = jobs.find((item) => item.id === pendingFollow.jobId && (item.clientId === clientId || item.clientName === person.name));
              if (job) {
                const followUps = (job.followUps ?? []).map((item) => (item.kind === pendingFollow.kind ? { ...item, done: true } : item));
                openBook().updateJob(job.id, { followUps });
              }
              setPendingFollow(null);
            }
            refreshBook();
            setThreadDraft("");
            setSentTo(clientId);
            setBanner("");
          }}
          sentTo={sentTo}
          onCall={callClient}
          onLeave={(clientId, kind, body) => {
            const person = clients.find((item) => item.id === clientId);
            if (!person) return;
            const saved = openBook().appendMessage({ clientId, name: person.name, kind, who: "her", body });
            if ("error" in saved) {
              setBanner(saved.error);
              return;
            }
            remember(kind, person.name, body, clientId);
            refreshBook();
          }}
          businessName={settings.businessName}
          calling={calling === threadFor}
          callNote={callNote}
          onCallNote={setCallNote}
          onEnd={endCall}
          onHome={showHome}
          onBack={goBack}
          onPhotos={openCapture}
        />
      ) : null}
      {tool === "invoice" ? (
        <InvoiceScreen
          jobs={jobs.filter((job) => job.status === "done" || ((job.status === "booked" || job.status === "in_progress") && !job.paidOn))}
          selectedId={invoiceFor}
          businessName={settings?.businessName ?? ""}
          onOpen={(jobId) => setInvoiceFor(jobId || null)}
          onSend={(jobId, text) => {
            const job = jobs.find((item) => item.id === jobId);
            if (!job) return;
            const person = clients.find((item) => item.id === job.clientId || item.name === job.clientName);
            if (!person) {
              setBanner("Add them as a client first.");
              return;
            }
            remember("invoice", person.name, `Invoice ready for ${job.clientName}.`, person.id, jobId);
            textClient(person.id, text);
          }}
          onPaid={(jobId) => {
            const job = jobs.find((item) => item.id === jobId);
            if (job) runStep(job, "pay");
          }}
          onCard={(jobId, last4) => {
            const job = jobs.find((item) => item.id === jobId);
            if (!job) return;
            const saved = openBook().updateJob(jobId, { paidOn: localToday(), status: job.status === "quoted" ? "done" : job.status });
            if (!saved || "error" in saved) {
              setBanner(!saved ? "That job isn't in the book." : saved.error);
              return;
            }
            remember("invoice", job.clientName, `Paid ${formatMoney(job.totalCents)} by card ····${last4}.`, job.clientId ?? "", jobId);
            refreshBook();
            setBanner(`Recorded ${formatMoney(job.totalCents)} paid by card ····${last4}.`);
          }}
          payLink={(jobId) => {
            const job = jobs.find((item) => item.id === jobId);
            return job ? payAskFor(connections, handoffOf(job), job.id) : { href: null, note: null };
          }}
          onName={openRates}
          onConnections={() => {
            setTool(null);
            openConnections();
          }}
          onHome={showHome}
          onBack={goBack}
        />
      ) : null}
      {tool === "reviews" ? (
        <ReviewsScreen
          reviews={feed.filter((item) => item.kind === "review").map((item) => ({ name: item.name, line: item.line }))}
          asked={jobs.filter((job) => job.status === "done").map((job) => ({ name: job.clientName, asked: job.followUps?.some((item) => item.kind === "review" && item.done) === true }))}
          askName={jobs.find((job) => (job.status === "booked" || job.status === "in_progress") && job.clientId)?.clientName ?? ""}
          onAsk={askReview}
          onSave={(name, line) => {
            const person = clients.find((item) => item.name.toLowerCase() === name.toLowerCase());
            remember("review", name, line, person?.id ?? "");
            refreshBook();
            setBanner(`Saved what ${name} said.`);
          }}
          onHome={showHome}
          onBack={goBack}
        />
      ) : null}
      {tool === "team" ? (
        <TeamScreen
          jobs={jobs}
          crew={crew}
          passed={passed}
          passText={(jobId, memberId) => {
            const job = jobs.find((item) => item.id === jobId);
            const member = crew.find((item) => item.id === memberId);
            if (!job || !member) return { href: null, body: "" };
            const body = visitText(
              member,
              { client: shortName(job.clientName), town: job.town, rooms: roomNames(job) },
              helperWhen({ day: job.scheduledOn, startsAt: job.startsAt ?? null, endsAt: job.endsAt ?? null }),
              rates.businessName,
            );
            return { href: member.phone ? textOnPhone(member.phone, body) : null, body };
          }}
          onAssign={passJob}
          onUndo={undoPass}
          onAdd={async (name, phone, username, password) => {
            const problem = usernameProblem(username) ?? passwordProblem(password);
            if (problem) return problem;
            const added = openBook().addHelper({ name, phone, username, ...(await sealPassword(password)) });
            if ("error" in added) return added.error;
            refreshBook();
            setBanner(`${added.member.name} is on the crew.`);
            return null;
          }}
          onCopy={(line) => void copyLine(line)}
          onBack={goBack}
          onHome={showHome}
        />
      ) : null}
      {tool === "ledger" ? (
        <LedgerScreen
          jobs={jobs}
          expenses={expenses}
          today={localToday()}
          onAdd={(expense) => {
            const saved = openBook().saveExpense(expense);
            if ("error" in saved) {
              setBanner(saved.error);
              return;
            }
            refreshBook();
            setBanner(`Recorded ${saved.expense.memo}.`);
          }}
          onBack={goBack}
          onHome={showHome}
        />
      ) : null}
      {tool === "posts" ? (
        <PostsScreen
          posts={deskPosts({
            town: jobs.find((job) => job.status === "booked" || job.status === "in_progress")?.town ?? "",
            when: (() => {
              const day = jobs.find((job) => job.scheduledOn)?.scheduledOn;
              return day ? spokenDate(day) : "";
            })(),
            reviewName: feed.find((item) => item.kind === "review")?.name ?? "",
            reviewLine: feed.find((item) => item.kind === "review")?.line ?? "",
            offerName: jobs.find((job) => job.status === "quoted")?.clientName ?? "",
            offerAmount: (() => {
              const quoted = jobs.find((job) => job.status === "quoted");
              return quoted ? formatMoney(quoted.totalCents) : "";
            })(),
            photos: revealPair(jobs, requests),
          })}
          photoUrl={(id) => openPhotos().get(id)}
          posted={posted}
          instagram={connections.instagram}
          facebook={connections.facebook}
          onPost={postIt}
          onCopy={(line) => void copyLine(line)}
          onHome={showHome}
          onBack={goBack}
        />
      ) : null}

      {tool === "estimate" && estimateJob ? (
        <EstimateScreen
          job={estimateJob}
          jobs={jobs}
          settings={rates}
          connections={connections}
          photos={photosFor[estimateJob.id] ?? []}
          today={localToday()}
          onBack={() => {
            setTool(null);
            setTab("flat");
            setFace("today");
          }}
          onSent={() => markSent(estimateJob)}
          onOpenConnections={() => {
            setTool(null);
            openConnections();
          }}
        />
      ) : null}

      {tool === null && tab === "home" ? (
        <HomeScreen
          jobs={dayJobs}
          clients={visibleClients}
          today={localToday()}
          onNext={runNext}
          onOpen={(place, id) => {
            if (place === "lead") {
              openLead(id ?? "");
              return;
            }
            if (place === "estimate") {
              const job = jobs.find((item) => item.id === id);
              if (job?.visit) startFrom(job);
              else priceARoom();
              return;
            }
            openTool(place, id);
          }}
          onCheck={checkTexts}
          feed={feed}
          messages={messages}
          waiting={waiting.length}
          who={who?.name ?? ""}
          business={rates.businessName}
          report={{
            open: bookTotals(jobs).line,
            lines: crew.length > 1 ? ["Everyone's work"] : [],
          }}
          onSwitch={() => signAs(null)}
          answer={answer}
          onUndo={undoAnswer}
          requests={requests}
          onCapture={() => openCapture(null)}
          onQuote={priceARoom}
          onNew={(note) => void takeLead(note)}
          onDraft={draftStep}
          onNudge={(jobId) => {
            const job = jobs.find((item) => item.id === jobId);
            if (!job) return;
            const person = clients.find((item) => item.id === job.clientId || item.name === job.clientName);
            if (!person) {
              setBanner("Add them as a client first.");
              return;
            }
            setThreadFor(person.id);
            setThreadDraft(nudgeText(job, daysOut(job, localToday()) ?? 1));
            setSentTo(null);
            setTool("thread");
            setTab("desk");
          }}
        />
      ) : null}

      {tool === null && tab === "flat" && face === "today" ? (
        <Today
          jobs={dayJobs}
          steps={steps}
          clients={visibleClients}
          connections={connections}
          onQuote={priceARoom}
          onSentence={(note) => void takeLead(note)}
          onRefresh={refreshBook}
          onResult={setBanner}
          onRemember={remember}
          onDone={jobFinished}
          onReachPerson={(person, kind) => {
            if (kind === "call") callClient(person.id);
            else textClient(person.id, `Hi ${person.name.split(" ")[0]}, I can help with that. What day works?`);
          }}
          onBack={goBack}
        />
      ) : null}
      {tool === null && tab === "flat" && face === "quote" ? (
        <QuotePanel
          onToday={fromPhoto ? showHome : showToday}
          onHome={showHome}
          backLabel={fromPhoto ? "Home" : "Today"}
          modelOn={modelOn}
          draft={draft}
          setDraft={setDraft}
          towns={rates.serviceTowns}
          priced={priced}
          saving={saving}
          suggestion={suggestion}
          onSave={(notes, photos) => void saveQuote(notes, photos)}
          materialCosts={rates.materialCosts}
          onEditMaterials={() => setMaterialsCustom(true)}
          onUseSuggestion={() => {
            setMaterialsCustom(false);
            setDraft((current) => ({ ...current, materials: suggestion }));
          }}
          onApplyNote={applyNote}
          rates={rates}
          promise={clientPromise(rates)}
          savedMark={savedMark}
          prior={offerPrior}
          onUsePrior={() => {
            if (offerPrior) startFrom(offerPrior);
          }}
          fromRequest={pricingRequest ? { offer: requestScope(pricingRequest).offer } : null}
          ranges={spaceRanges(
            { service: draft.service, spaceIds: draft.spaceIds, rooms: draft.rooms, condition: draft.condition, donate: draft.tasks?.includes("donate") },
            rates,
            jobs,
          )}
        />
      ) : null}
      {tool === null && tab === "people" ? (
        <Clients
          steps={steps}
          clients={visibleClients}
          jobs={signedIn === ownerId ? jobs : mine}
          openId={openPerson}
          adding={addingClient}
          onOpen={setOpenPerson}
          onAdding={setAddingClient}
          onBack={showClients}
          onQuote={priceARoom}
          onRefresh={refreshBook}
          onResult={setBanner}
          onHome={showHome}
          onRemember={remember}
          onDone={jobFinished}
          onReach={(person, kind) => {
            if (kind === "call") callClient(person.id);
            else textClient(person.id, `Hi ${person.name.split(" ")[0]}, I can help with that. What day works?`);
          }}
          connections={connections}
          requests={requests}
          onPhotos={(person) => openCapture(person.id)}
          onDraft={draftStep}
          onFollow={(jobId, kind) => {
            const job = jobs.find((item) => item.id === jobId);
            const person = clients.find((item) => item.id === job?.clientId || item.name === job?.clientName);
            if (!job || !person) return;
            setPendingFollow({ jobId, kind });
            setThreadFor(person.id);
            setThreadDraft(followText(person.name, kind));
            setSentTo(null);
            setTool("thread");
            setTab("desk");
          }}
        />
      ) : null}
      {tool === null && tab === "desk" ? (
        <div className="desk">
          {desk !== "hub" ? (
            <div className="back-row">
              <button className="text-btn" type="button" onClick={backDesk}>
                Back
              </button>
              <button className="text-btn" type="button" onClick={showHome}>
                Home
              </button>
            </div>
          ) : null}
          {desk === "hub" ? (
            <BusinessHub
              bookingsLine={(() => {
                const visits = jobs
                  .filter((job) => (job.status === "booked" || job.status === "in_progress") && job.scheduledOn)
                  .slice()
                  .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""));
                const next = visits[0]?.scheduledOn ? spokenDate(visits[0].scheduledOn) : "none yet";
                return `${visits.length} booked, next ${next}`;
              })()}
              invoicesLine={(() => {
                const open = jobs.filter((job) => job.status === "done" && !job.paidOn);
                const cents = open.reduce((sum, job) => sum + job.totalCents, 0);
                return `${open.length} unpaid, ${formatMoney(cents)}`;
              })()}
              textsLine={waiting.length === 1 ? "1 to answer" : `${waiting.length} to answer`}
              showTeam={crew.filter((member) => member.role === "owner").length > 1}
              reviewsLine={`${jobs.filter((job) => job.status === "done" && job.followUps?.some((item) => item.kind === "review" && item.done)).length} asked, ${jobs.filter((job) => job.status === "done" && !job.followUps?.some((item) => item.kind === "review" && item.done)).length} not asked`}
              onTax={() => {
                const shelf = openBook().load();
                const csv = taxCsv(shelf.jobs, shelf.expenses);
                const blob = new Blob([csv], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "tax-time.csv";
                link.click();
                URL.revokeObjectURL(url);
                setBanner("Tax time export downloaded.");
              }}
              onOpen={(place) => openTool(place)}
              onBookings={() => setDesk("book")}
              onRates={() => setDesk("rates")}
              onConnections={openConnections}
              onHome={showHome}
              onBack={goBack}
              onLegal={setLegal}
            />
          ) : null}
          {desk === "book" ? (
            <JobsPanel
              jobs={jobs}
              setJobs={setJobs}
              onQuoteAgain={startFrom}
              onResult={setBanner}
              onDone={(job) => setAfterDone({ jobId: job.id, tab, desk, offer: true, naming: false })}
              connections={connections}
              settings={rates}
              crew={crew}
              onRunSaved={refreshBook}
              onOpenConnections={openConnections}
              onImported={() => {
                const shelf = openBook().load();
                setSettings(shelf.settings);
                setConnections(shelf.connections);
                setJobs(shelf.jobs);
                setClients(shelf.clients);
                setBanner("The book is back on this phone.");
              }}
              onUsePace={(factor) => {
                if (!settings) return;
                const next = { ...settings, measuredFactor: factor };
                const saved = openBook().saveSettings(next);
                if ("error" in saved) {
                  setBanner(saved.error);
                  return;
                }
                setSettings(saved);
                setBanner("The next quote uses how long the finished jobs took.");
              }}
            />
          ) : null}
          {desk === "connections" ? (
            <ConnectionsPanel
              connections={connections}
              jobs={jobs}
              onSaved={setConnections}
              onMatch={recordBankMatch}
            />
          ) : null}
          {desk === "rates" && settings ? <RatesPanel settings={settings} setSettings={ratesSaved} /> : null}
        </div>
      ) : null}
    </main>
  );
}

function Today({
  jobs,
  steps,
  clients,
  connections,
  onQuote,
  onSentence,
  onRefresh,
  onResult,
  onRemember,
  onDone,
  onReachPerson,
  onBack,
}: {
  jobs: Job[];
  steps: QuoteSteps;
  clients: Person[];
  connections: Connections;
  onQuote: (person?: Person) => void;
  onSentence: (note: string) => void;
  onRefresh: () => void;
  onResult: (message: string) => void;
  onRemember: (kind: FeedKind, name: string, line: string, clientId?: string, jobId?: string) => void;
  onDone: (job: Job) => void;
  onReachPerson: (person: Person, kind: "text" | "call") => void;
  onBack: () => void;
}) {
  const today = localToday();
  const stops = useMemo(() => todayStops(jobs, today), [jobs, today]);
  const empty = nothingToday(nextVisitAfter(jobs, today));
  const [openFinish, setOpenFinish] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [depositApplies, setDepositApplies] = useState(false);

  function saveChecklist(job: Job, checklist: SpaceCheck[]) {
    const saved = openBook().updateJob(job.id, { checklist, ...(job.startedAt ? {} : { startedAt: new Date().toISOString() }) });
    if (!saved || "error" in saved) {
      onResult(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    onRefresh();
  }

  function saveNotes(job: Job, notes: string) {
    if (notes === job.notes) return;
    const saved = openBook().updateJob(job.id, { notes });
    if (!saved || "error" in saved) {
      onResult(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    onRefresh();
  }

  function savePhoto(job: Job, spaceId: SpaceCheck["spaceId"], file: File) {
    void shrinkPhoto(file).then((url) => {
      const kept = openPhotos().keep(url);
      if (!("id" in kept)) {
        onResult(kept.error);
        return;
      }
      const list = checklistFor(job.visit?.spaceIds ?? [], job.checklist ?? [], job.assigneeId ?? "");
      const row = list.find((item) => item.spaceId === spaceId);
      const next = row?.beforeId ? withAfter(list, spaceId, kept.id) : withBefore(list, spaceId, kept.id);
      saveChecklist(job, next);
    });
  }

  function finish(job: Job) {
    const dollars = Number(amount.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(dollars) || dollars < 0) {
      onResult("Enter the final amount.");
      return;
    }
    const cents = Math.round(dollars * 100);
    const saved = openBook().updateJob(job.id, {
      status: "done",
      totalCents: cents,
      depositOn: depositApplies ? job.depositOn || today : null,
      reviewOn: dayAfter(dayAfter(today)),
      followUps: job.followUps?.length ? job.followUps : planFollowUps(today),
    });
    if (!saved || "error" in saved) {
      onResult(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    onRemember("invoice", job.clientName, `Invoice open for ${formatMoney(cents)}.`, job.clientId, job.id);
    onRefresh();
    setOpenFinish(null);
    onResult(`${job.clientName} is done. The invoice and the review ask are queued.`);
    onDone(saved.job);
  }

  return (
    <section className="today banded">
      <h2>Today</h2>
      <div className="band">
        {stops.length === 0 ? <p className="say">{empty}</p> : null}
        {stops.map((stop) => {
          const job = jobs.find((item) => item.id === stop.id);
          if (!job) return null;
          const rooms = checklistFor(job.visit?.spaceIds ?? [], job.checklist ?? [], job.assigneeId ?? "");
          return (
            <article className="day-card day-next visit-day" key={stop.id}>
              <p className="step-label">
                {clockLabel(stop.startsAt)}
                {clockLabel(stop.startsAt) ? " · " : ""}
                {stop.statusText} · {stop.nextAction}
              </p>
              <h3>{stop.clientName}</h3>
              {(() => {
                const person = clients.find((item) => item.id === job.clientId);
                const photoId = person?.photoIds?.[0];
                const url = photoId ? openPhotos().get(photoId) : null;
                return url ? <img className="row-thumb" src={url} alt="" /> : null;
              })()}
              <a className="primary wide" href={stop.mapsUrl} target="_blank" rel="noopener noreferrer">
                {stop.town}
              </a>
              <p>
                {stop.driveMinutes} min from {stop.from}
              </p>
              <p>
                {stop.serviceName}
                {stop.rooms.length > 0 ? ` · ${stop.rooms.join(", ")}` : ""}
              </p>
              {rooms.map((room) => (
                <div key={room.spaceId}>
                  <p className="step-label">{stop.rooms[(job.visit?.spaceIds ?? []).indexOf(room.spaceId)] ?? room.spaceId}</p>
                  <div className="chips" role="group" aria-label={`${stop.clientName} checklist`}>
                    {INSTALL_STEPS.map((step) => (
                      <button
                        key={step.id}
                        type="button"
                        aria-pressed={room.done.includes(step.id)}
                        onClick={() => saveChecklist(job, toggleStep(rooms, room.spaceId, step.id as InstallStep))}
                      >
                        {step.name}
                      </button>
                    ))}
                  </div>
                  {room.beforeId || room.afterId ? (
                    <div className="pair">
                      {room.beforeId && openPhotos().get(room.beforeId) ? (
                        <img src={openPhotos().get(room.beforeId) ?? ""} alt="Before" />
                      ) : null}
                      {room.afterId && openPhotos().get(room.afterId) ? (
                        <img src={openPhotos().get(room.afterId) ?? ""} alt="After" />
                      ) : null}
                    </div>
                  ) : null}
                  <label className="secondary wide file-btn">
                    {room.beforeId && room.afterId ? "Before and after saved" : room.beforeId ? "Add the after photo" : "Before / After"}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      aria-label={`Before / After for ${stop.clientName}`}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) savePhoto(job, room.spaceId, file);
                      }}
                    />
                  </label>
                </div>
              ))}
              <label className="run-check">
                <input
                  type="checkbox"
                  checked={job.postOk === true}
                  onChange={(event) => {
                    const saved = openBook().updateJob(job.id, { postOk: event.target.checked });
                    if (!saved || "error" in saved) onResult(!saved ? "That job isn't in the book." : saved.error);
                    else onRefresh();
                  }}
                />
                OK to post
              </label>
              <label>
                Notes
                <textarea
                  aria-label={`Notes for ${stop.clientName}`}
                  defaultValue={stop.notes}
                  onBlur={(event) => saveNotes(job, event.target.value)}
                />
              </label>
              {openFinish === job.id ? (
                <form
                  className="visit-finish"
                  onSubmit={(event) => {
                    event.preventDefault();
                    finish(job);
                  }}
                >
                  <label className="run-spent">
                    Final amount
                    <input
                      inputMode="decimal"
                      aria-label="Final amount"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  </label>
                  <label className="run-check">
                    <input type="checkbox" checked={depositApplies} onChange={(event) => setDepositApplies(event.target.checked)} />
                    The deposit applies
                  </label>
                  <button className="primary wide" type="submit">
                    Finish visit
                  </button>
                </form>
              ) : (
                <button
                  className="primary wide"
                  type="button"
                  onClick={() => {
                    setOpenFinish(job.id);
                    setAmount(String(Math.round(job.totalCents / 100)));
                    setDepositApplies(Boolean(job.depositOn));
                  }}
                >
                  Finish visit
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function clockLabel(value: string | null): string {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return "";
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  const shown = hour % 12 === 0 ? 12 : hour % 12;
  return `${shown}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

function DayRow({
  card,
  job,
  connections,
  date,
  onDate,
  onAct,
  onPhone,
  onEstimate,
  lead = false,
}: {
  card: DayCard;
  job: Job | null;
  connections: Connections;
  date: string;
  onDate: (value: string) => void;
  onAct: (job: Job, action: DayAction) => void;
  onPhone: (job: Job, phone: string) => void;
  onEstimate?: (job: Job) => void;
  lead?: boolean;
}) {
  const [phone, setPhone] = useState("");
  const [pickDay, setPickDay] = useState(false);
  const [addPhone, setAddPhone] = useState(false);
  const payAccounts = usePayAccounts();
  if (!job) return null;
  const needsNumber = !card.action && !job.phone.trim() && (job.status === "booked" || job.status === "in_progress");
  const calendarHref = googleCalendarUrl(handoffOf(job));
  const pay = payAskFor(connections, handoffOf(job), job.id);
  return (
    <article className={lead ? "day-card day-next" : "day-card"}>
      <div>
        <h3>{card.clientName}</h3>
        <p>
          {card.statusText} · {card.label}
          {card.detail ? ` · ${card.detail}` : ""}
          {card.when === "No date" ? "" : ` · ${card.when}`}
        </p>
      </div>
      <span className="money-cell">
        <strong className="money">{formatMoney(card.action === "pay" ? owedCents(job) : workCents(job))}</strong>
        {card.action === "pay" && job.depositOn ? <small>deposit {formatMoney(job.totalCents - owedCents(job))} in</small> : extrasLine(job) ? <small>{extrasLine(job)}</small> : null}
      </span>
      {card.action === "calendar" && calendarHref ? (
        <div className="day-act one">
          <a className="primary" href={calendarHref} target="_blank" rel="noopener noreferrer" onClick={() => onAct(job, "calendar")}>
            {card.label}
          </a>
        </div>
      ) : card.action === "pay" ? (
        <div className={canAsk(pay, payAccounts.status) ? "day-act" : "day-act one"}>
          <PayButton ask={pay} className="secondary">
            Ask them to pay
          </PayButton>
          <button className="primary" type="button" onClick={() => onAct(job, "pay")}>
            They paid
          </button>
        </div>
      ) : card.action === "book" && !job.depositOn ? (
        onEstimate ? (
          <div className="day-act one">
            <button className="primary" type="button" onClick={() => onEstimate(job)}>
              {card.label}
            </button>
          </div>
        ) : (
          <div className="day-act one">
            <button className="primary" type="button" onClick={() => onAct(job, "book")}>
              {card.label}
            </button>
          </div>
        )
      ) : card.action === "book" && !job.scheduledOn ? (
        <form
          className="day-act"
          onSubmit={(event) => {
            event.preventDefault();
            onAct(job, "book");
          }}
        >
          {pickDay ? (
            <label>
              What day?
              <input type="date" value={date} aria-label={`Date for ${card.clientName}`} onChange={(event) => onDate(event.target.value)} required />
            </label>
          ) : (
            <button className="text-btn" type="button" onClick={() => setPickDay(true)}>
              A different day
            </button>
          )}
          <button className="primary" type="submit">
            {card.label}
          </button>
        </form>
      ) : card.action ? (
        <div className="day-act one">
          <button className="primary" type="button" onClick={() => onAct(job, card.action as DayAction)}>
            {card.label}
          </button>
        </div>
      ) : needsNumber ? (
        <form
          className="day-act"
          onSubmit={(event) => {
            event.preventDefault();
            onPhone(job, phone);
          }}
        >
          <label>
            Phone
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              aria-label={`Phone for ${card.clientName}`}
            />
          </label>
          <button className="primary" type="submit">
            Send a text
          </button>
        </form>
      ) : null}
      {card.action === "book" && !(addPhone && !job.phone.trim()) ? (
        <div className="day-quiet">
          {job.phone.trim() ? (
            <button className="text-btn" type="button" onClick={() => onAct(job, "text")}>
              Send a text
            </button>
          ) : (
            <button className="text-btn" type="button" onClick={() => setAddPhone(true)}>
              Add their number
            </button>
          )}
        </div>
      ) : null}
      {card.action === "book" && addPhone && !job.phone.trim() ? (
        <form
          className="day-act"
          onSubmit={(event) => {
            event.preventDefault();
            onPhone(job, phone);
          }}
        >
          <label>
            Phone
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              aria-label={`Phone for ${card.clientName}`}
            />
          </label>
          <button className="secondary" type="submit">
            Send a text
          </button>
        </form>
      ) : null}
    </article>
  );
}

function LeadRow({
  card,
  person,
  featured,
  onReach,
  onQuote,
  onPhone,
}: {
  card: DayCard;
  person: Person;
  featured: boolean;
  onReach: (person: Person, kind: "text" | "call") => void;
  onQuote: (person: Person) => void;
  onPhone: (person: Person, phone: string) => void;
}) {
  const [phone, setPhone] = useState("");
  const href = callUrl(person.phone);
  return (
    <article className={featured ? "day-card day-next" : "day-card"}>
      <div>
        <h3>{person.name}</h3>
        <p>
          {card.statusText} · {card.label}
          {card.detail ? ` · ${card.detail}` : ""}
        </p>
      </div>
      {card.action === "price" ? (
        <div className="day-act one">
          <button className="primary" type="button" onClick={() => onQuote(person)}>
            {card.label}
          </button>
        </div>
      ) : href ? (
        <div className="day-act">
          <button className="secondary" type="button" onClick={() => onReach(person, "text")}>
            Text
          </button>
          <button className="primary" type="button" onClick={() => onReach(person, "call")}>
            {card.label}
          </button>
        </div>
      ) : (
        <form
          className="day-act"
          onSubmit={(event) => {
            event.preventDefault();
            onPhone(person, phone);
          }}
        >
          <label>
            Phone
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              aria-label={`Phone for ${person.name}`}
            />
          </label>
          <button className="primary" type="submit">
            Save
          </button>
        </form>
      )}
    </article>
  );
}

function handoffOf(job: Job): Handoff {
  return {
    clientName: job.clientName,
    email: job.email,
    phone: job.phone,
    town: job.town,
    serviceName: job.serviceName,
    scheduledOn: job.scheduledOn ?? "",
    spoken: job.spoken,
    totalCents: job.totalCents,
    businessName: openBook().load().settings.businessName,
    startsAt: job.startsAt ?? undefined,
    endsAt: job.endsAt ?? undefined,
  };
}

function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function dayAfter(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  return date.toISOString().slice(0, 10);
}

function loadFrame(url: string): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      createImageBitmap(image).then(resolve, reject);
    };
    image.onerror = () => reject(new Error("That photo didn't load."));
    image.src = url;
  });
}

function Mark({ large = false, slim = false }: { large?: boolean; slim?: boolean }) {
  return (
    <span className={large ? "mark large" : slim ? "mark slim" : "mark"}>
      <span className="mark-neatly">neatly</span>
      <svg className="mark-line" viewBox="180 688 660 56" aria-hidden="true" focusable="false">
        <path d="M212 702Q512 730 812 702" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" />
      </svg>
      <span className="mark-os">os</span>
    </span>
  );
}

function FirstRun({
  askBusiness,
  onOpen,
  onJoin,
  onLegal,
  onBack,
}: {
  askBusiness: boolean;
  onOpen: (
    fields: { businessName: string; dayRateCents: number; username: string; passwordSalt: string; passwordHash: string },
    fresh: boolean,
  ) => { field: "name" | "rate" | "username" | "password"; message: string } | null;
  onJoin: (code: string) => Promise<string | null>;
  onLegal: (kind: "privacy" | "terms") => void;
  onBack?: () => void;
}) {
  const [name, setName] = useState("");
  const [rate, setRate] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<{ field: "name" | "rate" | "username" | "password"; message: string } | null>(null);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const nameField = useRef<HTMLInputElement>(null);
  const rateField = useRef<HTMLInputElement>(null);
  const userField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);

  async function submit() {
    if (askBusiness && name.trim() === "") {
      setProblem({ field: "name", message: "Add your business name. Clients see it on estimates." });
      nameField.current?.focus();
      return;
    }
    if (askBusiness) {
      const cents = Math.round(Number(rate.replace(/[^\d.]/g, "") || 0) * 100);
      if (!Number.isFinite(cents) || cents < 5000 || cents > 1000000) {
        setProblem({ field: "rate", message: "Add a day rate between $50 and $10,000." });
        rateField.current?.focus();
        return;
      }
    }
    const user = usernameProblem(username);
    const pass = passwordProblem(password);
    if (user) {
      setProblem({ field: "username", message: user });
      userField.current?.focus();
      return;
    }
    if (pass) {
      setProblem({ field: "password", message: pass });
      passwordField.current?.focus();
      return;
    }
    const sealed = await sealPassword(password);
    const found = onOpen(
      {
        businessName: name,
        dayRateCents: Math.round(Number(rate.replace(/[^\d.]/g, "") || 0) * 100),
        username,
        ...sealed,
      },
      askBusiness,
    );
    setProblem(found);
    if (found?.field === "name") nameField.current?.focus();
    if (found?.field === "rate") rateField.current?.focus();
  }

  return (
    <form
      className="gate-screen"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {onBack ? (
        <div className="back-row">
          <button className="text-btn" type="button" onClick={onBack}>
            Back
          </button>
        </div>
      ) : null}
      <Mark large />
      <h2>{askBusiness ? "Your book" : "Your sign-in"}</h2>
      <p className="say">
        {askBusiness
          ? "Your business name and day rate, once, then a username and password."
          : "A username and password, once, and the book you already have stays."}
      </p>
      {askBusiness ? (
        <>
          <label className={problem?.field === "name" ? "field bad" : "field"}>
            Your business name
            <input
              ref={nameField}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Clients see it on estimates"
              autoComplete="organization"
              aria-invalid={problem?.field === "name"}
            />
            {problem?.field === "name" ? <span className="field-error">{problem.message}</span> : null}
          </label>
          <label className={problem?.field === "rate" ? "field bad" : "field"}>
            Your day rate, $
            <input
              ref={rateField}
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              inputMode="decimal"
              aria-invalid={problem?.field === "rate"}
            />
            {problem?.field === "rate" ? <span className="field-error">{problem.message}</span> : null}
          </label>
        </>
      ) : null}
      <label className={problem?.field === "username" ? "field bad" : "field"}>
        Username
        <input
          ref={userField}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          aria-invalid={problem?.field === "username"}
        />
        {problem?.field === "username" ? <span className="field-error">{problem.message}</span> : null}
      </label>
      <label className={problem?.field === "password" ? "field bad" : "field"}>
        Password
        <input
          ref={passwordField}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          autoComplete="new-password"
          aria-invalid={problem?.field === "password"}
        />
        {problem?.field === "password" ? <span className="field-error">{problem.message}</span> : null}
      </label>
      <div className="gate-choices">
        <button className="primary" type="submit">
          {askBusiness ? "Open my book" : "Save and open"}
        </button>
        <button className="text-btn" type="button" onClick={() => setJoining((open) => !open)}>
          Open a shared book
        </button>
      </div>
      {joining ? (
        <div className="gate-choices">
          <label className="field">
            Code from the other phone
            <input value={code} onChange={(event) => setCode(event.target.value)} aria-label="Code from the other phone" autoCapitalize="characters" />
          </label>
          {joinError ? <p className="field-error">{joinError}</p> : null}
          <button
            className="primary"
            type="button"
            onClick={() => {
              void onJoin(code).then((error) => setJoinError(error ?? ""));
            }}
          >
            Open it here
          </button>
        </div>
      ) : null}
      <LegalLinks onPick={onLegal} />
    </form>
  );
}

function SignIn({
  onSubmit,
  onLegal,
  demo = null,
  onOwn,
}: {
  onSubmit: (username: string, password: string) => Promise<string | null>;
  onLegal: (kind: "privacy" | "terms") => void;
  demo?: { username: string; password: string } | null;
  onOwn?: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [filling, setFilling] = useState(false);

  return (
    <form
      className="gate-screen"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit(username, password).then((error) => setProblem(error ?? ""));
      }}
    >
      <Mark large />
      <h2>Sign in</h2>
      <p className="say">Your username and password.</p>
      <label className={problem ? "field bad" : "field"}>
        Username
        <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" />
      </label>
      <label className={problem ? "field bad" : "field"}>
        Password
        <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" />
        {problem ? <span className="field-error">{problem}</span> : null}
      </label>
      <div className="gate-choices">
        <button className="primary" type="submit">
          Sign in
        </button>
      </div>
      {demo ? (
        <aside className="demo-sign">
          <p className="demo-kicker">Demo organizer</p>
          <p>
            Username <strong>{demo.username}</strong>
          </p>
          <p>
            Password <strong>{demo.password}</strong>
          </p>
          <button
            className="secondary"
            type="button"
            disabled={filling}
            onClick={() => {
              if (filling) return;
              setFilling(true);
              setUsername(demo.username);
              setPassword(demo.password);
              setProblem("");
              window.setTimeout(() => {
                void onSubmit(demo.username, demo.password).then((error) => {
                  setProblem(error ?? "");
                  setFilling(false);
                });
              }, 450);
            }}
          >
            Fill and sign in
          </button>
        </aside>
      ) : null}
      {onOwn ? (
        <button className="text-btn" type="button" onClick={onOwn}>
          Start my own
        </button>
      ) : null}
      <LegalLinks onPick={onLegal} />
    </form>
  );
}

async function framesOf(urls: string[]): Promise<SightSample[]> {
  const samples: SightSample[] = [];
  for (const url of urls) {
    const bitmap = await loadFrame(url);
    try {
      const width = Math.min(96, bitmap.width);
      const height = Math.max(1, Math.round((bitmap.height / Math.max(bitmap.width, 1)) * width));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) continue;
      context.drawImage(bitmap, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height);
      samples.push(samplePixels(pixels.data, width, height));
    } finally {
      bitmap.close();
    }
  }
  return samples;
}

function QuotePanel({
  onToday,
  onHome,
  backLabel = "Today",
  modelOn,
  draft,
  setDraft,
  towns,
  priced,
  saving,
  suggestion,
  materialCosts,
  onSave,
  onEditMaterials,
  onUseSuggestion,
  onApplyNote,
  rates,
  promise,
  savedMark,
  prior,
  onUsePrior,
  fromRequest = null,
  ranges = [],
}: {
  onToday: () => void;
  onHome: () => void;
  backLabel?: string;
  modelOn: boolean;
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  towns: string[];
  priced: ReturnType<typeof priceQuote>;
  saving: boolean;
  suggestion: MaterialLine[];
  materialCosts: Record<string, number>;
  onSave: (notes?: string, photos?: string[]) => void;
  onEditMaterials: () => void;
  onUseSuggestion: () => void;
  onApplyNote: (fill: NoteFill) => void;
  rates: Settings;
  promise: string;
  savedMark: string;
  prior: Job | null;
  onUsePrior: () => void;
  /** Set when the estimate starts from photos a client sent. Their scope is a guess, so a reading here may still refine it. */
  fromRequest?: { offer: TaskId[] } | null;
  ranges?: string[];
}) {
  const [nameHint, setNameHint] = useState("");
  const roomsOnly = draft.service === "whole-home" || draft.service === "move-in";
  const fixedVisit = draft.service === "dorm";
  const remote = draft.service === "virtual" || draft.service === "diy";
  const unchanged = quoteMark(draft) === savedMark && savedMark !== "";
  const canSave = priced.ok && !saving && !unchanged;
  const [note, setNote] = useState("");
  const [shots, setShots] = useState<string[]>([]);
  const [fromVideo, setFromVideo] = useState(false);
  const [reading, setReading] = useState(false);
  const [understood, setUnderstood] = useState("");
  const [read, setRead] = useState<{ from: "photo" | "video" | "note" | "client"; offer: TaskId[] } | null>(
    fromRequest ? { from: "client", offer: fromRequest.offer } : null,
  );
  const touched = useRef(
    new Set<"rooms" | "condition" | TaskId>(
      fromRequest
        ? []
        : [
            ...(draft.service !== "reset" || draft.spaceIds.join(",") !== starter.spaceIds.join(",") ? (["rooms"] as const) : []),
            ...(draft.condition !== starter.condition ? (["condition"] as const) : []),
          ],
    ),
  );
  const [noteSource, setNoteSource] = useState<"note" | "model" | "">("");
  const [allSpaces, setAllSpaces] = useState(false);
  const [more, setMore] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  const [listening, setListening] = useState(false);
  const listener = useRef<{ stop: () => void } | null>(null);
  const shownSpaces =
    allSpaces || draft.spaceIds.some((id) => !FIRST_SPACES.includes(id))
      ? SPACES
      : SPACES.filter((space) => FIRST_SPACES.includes(space.id));

  function noteForSave(): string {
    if (shots.length === 0) return draft.notes;
    const prefix = fromVideo ? "Estimated from the video." : "Estimated from the photo.";
    if (/photo|video/i.test(draft.notes)) return draft.notes;
    return draft.notes.trim() ? `${prefix} ${draft.notes.trim()}` : prefix;
  }

  function touch(...keys: ("rooms" | "condition" | TaskId)[]) {
    for (const key of keys) touched.current.add(key);
  }

  function tapTask(id: TaskId) {
    touch(id);
    if (id === "sort" || id === "hang" || id === "unpack" || id === "tune-up") touch("rooms");
    setDraft((current) => toggleTask(current, id, rates));
  }

  function startScope(from: "photo" | "video" | "note", offer: TaskId[], named: KeptTask[], seen: Touched) {
    setDraft((current) => ({ ...current, tasks: startTasks(current.tasks, named, seen) }));
    setRead({ from, offer });
  }

  function setService(service: ServiceId) {
    touch("rooms");
    setDraft((current) => ({
      ...current,
      service,
      spaceIds: defaultSpaces(service),
      rooms: service === "virtual" ? 1 : current.rooms,
    }));
  }

  function chooseSpace(id: SpaceId) {
    touch("rooms");
    setDraft((current) => {
      if (current.service === "whole-home" || current.service === "move-in" || current.service === "dorm") {
        return { ...current, service: "reset", spaceIds: [id] };
      }
      const has = current.spaceIds.includes(id);
      const spaceIds = has ? current.spaceIds.filter((space) => space !== id) : [...current.spaceIds, id];
      return {
        ...current,
        service: current.service === "weekday-fix" ? "weekday-fix" : "reset",
        spaceIds: spaceIds.length > 0 ? spaceIds : [id],
      };
    });
  }

  function toggleHouse() {
    touch("rooms");
    setDraft((current) => {
      if (current.service === "whole-home") {
        return {
          ...current,
          service: "reset",
          spaceIds: current.spaceIds.length > 0 ? [current.spaceIds[0]] : ["pantry"],
        };
      }
      return { ...current, service: "whole-home", rooms: current.rooms >= 1 ? current.rooms : 6 };
    });
  }

  async function addPhotos(list: FileList | null) {
    if (!list || list.length === 0) return;
    setUnderstood("");
    try {
      const next: string[] = [];
      for (const file of Array.from(list)) {
        if (shots.length + next.length >= 4) break;
        next.push(await shrinkPhoto(file));
      }
      setFromVideo(false);
      setShots((current) => [...current, ...next].slice(0, 4));
    } catch (error) {
      setUnderstood(error instanceof Error ? error.message : "That photo didn't load.");
    }
  }

  async function addMedia(list: FileList | null) {
    if (!list || list.length === 0) return;
    const video = Array.from(list).find((file) => file.type.startsWith("video/"));
    if (video) await addVideo(video);
    else await addPhotos(list);
  }

  async function addVideo(file: File) {
    setReading(true);
    setUnderstood("");
    try {
      const frames = await framesFromVideo(file);
      setFromVideo(true);
      setShots(frames);
    } catch (error) {
      setUnderstood(error instanceof Error ? error.message : "That video didn't open.");
    } finally {
      setReading(false);
    }
  }

  async function readTheNote() {
    const trimmed = note.trim();
    if (trimmed === "" && shots.length === 0) {
      setUnderstood("");
      setNoteSource("");
      return;
    }
    const named = tasksFromNote(trimmed);
    if (shots.length === 0 && !modelOn) {
      const fill = readNote(trimmed, towns);
      if (fill.spaceIds?.some((id) => !FIRST_SPACES.includes(id))) setAllSpaces(true);
      onApplyNote(fill);
      if (named.length > 0) startScope("note", [], named, touched.current);
      setUnderstood(fill.understood);
      setNoteSource("note");
      return;
    }
    setReading(true);
    try {
      let fill: NoteFill;
      let source: "note" | "model" = "note";
      let offer: TaskId[] = [];
      const fromThePicture = async () => {
        const seen = readSight(await framesOf(shots), fromVideo);
        offer = scopeFromSight(seen).offer;
        return sightFill(seen);
      };
      if (shots.length > 0 && !modelOn) {
        fill = await fromThePicture();
      } else {
        try {
          const result = await sendJson<{ fill: NoteFill; source: "note" | "model" }>("/api/read", {
            note: trimmed,
            photos: shots,
            fromVideo,
            towns,
          });
          fill = result.fill;
          source = result.source;
          const suggested = tasksFromModel(fill.tasks);
          for (const id of suggested.named) if (!named.includes(id)) named.push(id);
          for (const id of suggested.offer) if (!offer.includes(id)) offer.push(id);
        } catch (error) {
          if (shots.length > 0) {
            fill = await fromThePicture();
          } else if (error instanceof TypeError) {
            fill = readNote(trimmed, towns);
          } else {
            throw error;
          }
        }
      }
      if (shots.length > 0) fill = keepHerTaps(fill, touched.current);
      if (fill.spaceIds?.some((id) => !FIRST_SPACES.includes(id))) setAllSpaces(true);
      onApplyNote(fill);
      if (shots.length > 0) startScope(fromVideo ? "video" : "photo", offer, named, touched.current);
      else if (named.length > 0 || offer.length > 0) startScope("note", offer, named, touched.current);
      setUnderstood(shots.length > 0 && source === "note" ? "" : fill.understood);
      setNoteSource(source);
    } catch (error) {
      setUnderstood(error instanceof Error ? error.message : "That didn't read.");
      setNoteSource("");
    } finally {
      setReading(false);
    }
  }

  useEffect(() => {
    const speech = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setCanTalk(Boolean(speech.SpeechRecognition || speech.webkitSpeechRecognition));
    return () => listener.current?.stop();
  }, []);

  useEffect(() => {
    if (note.trim() === "" && shots.length === 0) return;
    const timer = setTimeout(() => void readTheNote(), shots.length > 0 ? 0 : 700);
    return () => clearTimeout(timer);
  }, [note, shots, fromVideo, modelOn]);

  function talk() {
    const speech = window as Window & {
      SpeechRecognition?: new () => SpeechListener;
      webkitSpeechRecognition?: new () => SpeechListener;
    };
    const Ctor = speech.SpeechRecognition || speech.webkitSpeechRecognition;
    if (!Ctor) return;
    listener.current?.stop();
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript?.trim() ?? "";
      if (said) setNote((current) => (current.trim() ? `${current.trim()} ${said}` : said));
    };
    rec.onend = () => setListening(false);
    listener.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <form
      className="stage"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.clientName.trim() === "") {
          setNameHint("Add a name first.");
          return;
        }
        if (canSave) onSave(noteForSave(), shots);
      }}
    >
      <div className="back-row">
        <button className="text-btn today-back" type="button" onClick={onToday}>
          Back
        </button>
        {backLabel === "Home" ? null : (
          <button className="text-btn" type="button" onClick={onHome}>
            Home
          </button>
        )}
      </div>
      <p className="figure" aria-live="polite">
        {priced.ok ? formatMoney(priced.quote.laborCents) : "—"}
      </p>
      {priced.ok && extrasLine(priced.quote) ? <p className="note-line figure-extras">{extrasLine(priced.quote)}</p> : null}
      {ranges.map((line) => (
        <p className="note-line" key={line}>
          {line}
        </p>
      ))}
      {priced.ok ? (
        priced.quote.paceNote && !draft.tasks ? (
          <div className="say-block">
            <p className="note-line">{priced.quote.paceNote}</p>
          </div>
        ) : null
      ) : (
        <p className="warn">{priced.error}</p>
      )}

      {modelOn ? (
        <p className="note">Reading sends this photo and note off this phone. The price stays here.</p>
      ) : null}
      <div className="row-actions">
        <label className="secondary file-btn">
          Photo or video
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            aria-label="Add a photo or video"
            onChange={(event) => {
              void addMedia(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      {shots.length > 0 ? (
        <div className="shots">
          {shots.map((shot, index) => (
            <figure key={`${index}-${shot.slice(-12)}`}>
              <img src={shot} alt={fromVideo ? `Moment ${index + 1} from the video` : `Photo ${index + 1}`} />
              <button
                type="button"
                className="icon"
                aria-label={`Remove ${fromVideo ? "moment" : "photo"} ${index + 1}`}
                onClick={() => setShots((current) => current.filter((_, item) => item !== index))}
              >
                ×
              </button>
            </figure>
          ))}
        </div>
      ) : null}
      {noteSource === "model" && shots.length > 0 && !reading ? (
        <p className="empty">{fromVideo ? "Estimated from the video." : "Estimated from the photo."} The price still uses your rates.</p>
      ) : null}
      {reading ? <p className="empty">Reading the room.</p> : null}
      {understood && !reading ? <p className="empty">{understood}</p> : null}
      {draft.tasks ? (
        <section aria-label={`What ${PRODUCT_NAME} sees`} style={{ marginBottom: 10 }}>
          <p className="step-label">
            {read?.from === "client"
              ? RANGE_LABEL
              : read?.from === "video"
                ? "From the video"
                : read?.from === "photo"
                  ? "From the photo"
                  : read
                    ? "From what you said"
                    : "The work"}
          </p>
          <p className="say">{scopeSentence(draft)}</p>
          <div className="chips" role="group" aria-label="The work" style={{ marginTop: 12 }}>
            {TASKS.map((task) => (
              <button key={task.id} type="button" aria-pressed={tasksOn(draft).includes(task.id)} onClick={() => tapTask(task.id)}>
                {task.name}
              </button>
            ))}
          </div>
          <p className="note-line">{editLine(priced.ok ? priced.quote : null, draft.tasks.includes("donate"))}</p>
          <div className="chips">
            <button type="button" aria-pressed={draft.colorOrder === true} onClick={() => setDraft((current) => ({ ...current, colorOrder: !current.colorOrder }))}>
              Color order
            </button>
            {(draft.organizers ?? 1) > 1 ? (
              <span className="stepper">
                <button type="button" aria-label="One fewer organizer" onClick={() => setDraft((current) => ({ ...current, organizers: Math.max(1, (current.organizers ?? 2) - 1) }))}>
                  −
                </button>
                <strong>{draft.organizers} organizers</strong>
                <button type="button" aria-label="One more organizer" onClick={() => setDraft((current) => ({ ...current, organizers: Math.min(8, (current.organizers ?? 1) + 1) }))}>
                  +
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setDraft((current) => ({ ...current, organizers: 2 }))}>
                Price by headcount
              </button>
            )}
          </div>
          <p className="note-line">
            Color order adds a quarter day. Headcount prices one day rate per organizer. One organizer is the day rate as usual.
          </p>
          {priced.ok ? (
            daysLine(priced.quote, rates).map((line) => (
              <p className="note-line" key={line}>
                {line}
              </p>
            ))
          ) : (
            <p className="note-line">{draft.spaceIds.length === 0 ? "The price waits for a room." : priced.error}</p>
          )}
          {priced.ok && priced.quote.paceNote ? <p className="note-line">{priced.quote.paceNote}</p> : null}
        </section>
      ) : null}

      {draft.service === "virtual" ? (
        <div className="chips" role="group" aria-label="How long on the call">
          <button type="button" aria-pressed={draft.rooms !== 3} onClick={() => setDraft((current) => ({ ...current, rooms: 1 }))}>
            1 hour
          </button>
          <button type="button" aria-pressed={draft.rooms === 3} onClick={() => setDraft((current) => ({ ...current, rooms: 3 }))}>
            3 hours
          </button>
        </div>
      ) : null}
      {fixedVisit || remote ? null : (
        <>
        <p className="step-label">Tap the rooms</p>
        <div className="space-picks" role="group" aria-label="Rooms">
          <button className="house" type="button" aria-pressed={draft.service === "whole-home"} onClick={toggleHouse}>
            Whole house
          </button>
          {shownSpaces.map((space) => (
            <button
              key={space.id}
              type="button"
              aria-pressed={draft.service !== "whole-home" && draft.service !== "move-in" && draft.spaceIds.includes(space.id)}
              onClick={() => chooseSpace(space.id)}
            >
              {space.id === "kitchen" ? "Kitchen" : space.name}
            </button>
          ))}
          {shownSpaces.length < SPACES.length ? (
            <button className="house" type="button" onClick={() => setAllSpaces(true)}>
              More rooms
            </button>
          ) : null}
        </div>
        </>
      )}

      {roomsOnly ? (
        <div className="stepper visit-step">
          <button
            type="button"
            onClick={() => {
              touch("rooms");
              setDraft({ ...draft, rooms: Math.max(1, draft.rooms - 1) });
            }}
            aria-label="Fewer rooms"
          >
            −
          </button>
          <strong>{draft.rooms}</strong>
          <button
            type="button"
            onClick={() => {
              touch("rooms");
              setDraft({ ...draft, rooms: Math.min(20, draft.rooms + 1) });
            }}
            aria-label="More rooms"
          >
            +
          </button>
          <span>rooms</span>
        </div>
      ) : null}
      {fixedVisit ? <p className="promise">Closet, desk, and storage.</p> : null}

      <p className="step-label">How messy?</p>
      <div className="fullness" role="group" aria-label="How messy">
        {CONDITIONS.map((condition) => (
          <button
            key={condition.id}
            type="button"
            aria-pressed={draft.condition === condition.id}
            onClick={() => {
              touch("condition");
              setDraft({ ...draft, condition: condition.id });
            }}
          >
            {MESSY[condition.id]}
          </button>
        ))}
      </div>

      {prior?.visit ? (
        <p className="prior">
          Last time, {visitPhrase(prior)}.{" "}
          <button
            className="text-btn"
            type="button"
            onClick={() => {
              if (prior.visit?.spaceIds.some((id) => !FIRST_SPACES.includes(id))) setAllSpaces(true);
              touch("rooms", "condition");
              onUsePrior();
            }}
          >
            Start from that
          </button>
        </p>
      ) : null}

      <div className="commit">
        {nameHint ? <p className="warn name-hint">{nameHint}</p> : null}
        <label className="name-line">
          <span className="sr">Name</span>
          <input
            value={draft.clientName}
            onChange={(event) => {
              setNameHint("");
              setDraft({ ...draft, clientName: event.target.value });
            }}
            placeholder="Name"
            autoComplete="name"
            aria-label="Name"
          />
        </label>
        <button className="primary save-figure" type="submit" disabled={!canSave}>
          {saving ? "Saving…" : unchanged ? "Saved" : "Save"}
        </button>
      </div>

      <button className="text-btn more-toggle" type="button" onClick={() => setMore((open) => !open)}>
        {more ? "Fewer details" : "More details"}
      </button>
      {more ? (
      <div className="more-block">
      <p className="step-label">Or tell me</p>
      <div className="intake">
        {canTalk ? (
          <button className="secondary" type="button" onClick={talk}>
            {listening ? "Listening" : "Say it"}
          </button>
        ) : null}
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Type the room"
          aria-label="What you saw"
          enterKeyHint="done"
        />
      </div>
      {noteSource === "model" && shots.length === 0 && !reading ? <p className="empty">Got it. The price uses your rates.</p> : null}
      {priced.ok || promise ? (
        <section aria-label="What to say">
          <p className="step-label">What to say</p>
          {priced.ok ? priced.quote.spoken.map((line) => <p className="say" key={line}>{line}</p>) : null}
          {promise ? <p className="promise">{promise}</p> : null}
          {priced.ok && priced.quote.calendarNote ? <p className="note-line">{priced.quote.calendarNote}</p> : null}
        </section>
      ) : null}

      <section aria-label="Kind of visit">
        <p className="step-label">Kind of visit</p>
        <div className="chips">
          {SERVICES.map((service) => (
            <button
              key={service.id}
              type="button"
              aria-pressed={draft.service === service.id}
              onClick={() => setService(service.id)}
            >
              {PLAIN_SERVICE[service.id]}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="The supply list">
        <p className="step-label">The supply list</p>
          <p className="empty">Filled from the spaces. Counts are a starting list, and the costs are what you pay.</p>
          <div className="materials">
            {draft.materials.map((line, index) => {
              const catalog = MATERIALS.find((item) => item.id === line.id);
              return (
                <div className="material" key={`${line.id}-${index}`}>
                  <div>
                    <strong>{line.label}</strong>
                    <span className="unit">{catalog ? catalog.unit : "each"}</span>
                  </div>
                  <div className="stepper">
                    <button
                      type="button"
                      aria-label={`Fewer ${line.label}`}
                      onClick={() => changeMaterialQty(setDraft, onEditMaterials, index, line.qty - 1)}
                    >
                      −
                    </button>
                    <strong>{line.qty}</strong>
                    <button
                      type="button"
                      aria-label={`More ${line.label}`}
                      onClick={() => changeMaterialQty(setDraft, onEditMaterials, index, line.qty + 1)}
                    >
                      +
                    </button>
                  </div>
                  <input
                    aria-label={`${line.label} unit cost in dollars`}
                    inputMode="decimal"
                    value={line.unitCostCents / 100}
                    onChange={(event) => {
                      onEditMaterials();
                      updateMaterial(setDraft, index, {
                        unitCostCents: Math.max(0, Math.round(Number(event.target.value || 0) * 100)),
                      });
                    }}
                  />
                  <span>{formatMoney(line.qty * line.unitCostCents)}</span>
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Remove ${line.label}`}
                    onClick={() => {
                      onEditMaterials();
                      setDraft((current) => ({
                        ...current,
                        materials: current.materials.filter((_, i) => i !== index),
                      }));
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          <div className="chips">
            {MATERIALS.filter((item) => !draft.materials.some((line) => line.id === item.id)).map((item) => (
              <button
                key={item.id}
                type="button"
                className="preset"
                onClick={() => {
                  onEditMaterials();
                  setDraft((current) => ({
                    ...current,
                    materials: [
                      ...current.materials,
                      { id: item.id, label: item.name, qty: 1, unitCostCents: materialCosts[item.id] ?? item.defaultCents },
                    ],
                  }));
                }}
              >
                Add {item.name.toLowerCase()}
              </button>
            ))}
            <button type="button" className="preset" onClick={onUseSuggestion}>
              Fill from the spaces
            </button>
          </div>
          <label style={{ marginTop: 8 }}>
            Credit for what they already own
            <input
              inputMode="decimal"
              value={draft.ownedCreditCents / 100}
              onChange={(event) => {
                onEditMaterials();
                setDraft({ ...draft, ownedCreditCents: Math.max(0, Math.round(Number(event.target.value || 0) * 100)) });
              }}
            />
          </label>
      </section>

      <section aria-label="If they say yes">
        <p className="step-label">If they say yes</p>
        <div className="grid two">
          <label>
            Town
            <input
              value={draft.town}
              list="towns"
              onChange={(event) => setDraft({ ...draft, town: event.target.value })}
            />
            <datalist id="towns">
              {towns.map((town) => (
                <option key={town} value={town} />
              ))}
            </datalist>
          </label>
          <label>
            Phone
            <input value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} autoComplete="tel" />
          </label>
          <label>
            Email
            <input
              type="email"
              value={draft.email}
              onChange={(event) => setDraft({ ...draft, email: event.target.value })}
              autoComplete="email"
            />
          </label>
          <label>
            Date
            <input type="date" value={draft.scheduledOn} onChange={(event) => setDraft({ ...draft, scheduledOn: event.target.value })} />
          </label>
          <label>
            Notes
            <input
              value={draft.notes}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
            />
          </label>
        </div>
      </section>

      {draft.town.trim() === "" ? null : priced.ok
        ? priced.quote.warnings.map((warning) => (
            <p className="warn" key={warning}>
              {warning}
            </p>
          ))
        : null}
      </div>
      ) : null}
    </form>
  );
}

function Clients({
  steps,
  clients,
  jobs,
  openId,
  adding,
  onOpen,
  onAdding,
  onBack,
  onQuote,
  onRefresh,
  onResult,
  onHome,
  onRemember,
  onDone,
  onReach,
  connections,
  requests,
  onPhotos,
  onDraft,
  onFollow,
}: {
  clients: Person[];
  jobs: Job[];
  openId: string | null;
  adding: boolean;
  onOpen: (id: string | null) => void;
  onAdding: (open: boolean) => void;
  onBack: () => void;
  onQuote: (person: Person) => void;
  onRefresh: () => void;
  onResult: (message: string) => void;
  onHome: () => void;
  onRemember: (kind: FeedKind, name: string, line: string, clientId?: string, jobId?: string) => void;
  onDone: (job: Job) => void;
  onReach: (person: Person, kind: "text" | "call") => void;
  connections: Connections;
  steps: QuoteSteps;
  requests: Request[];
  onPhotos: (person: Person) => void;
  onDraft: (requestId: string, step: "start" | "text" | "drop") => void;
  onFollow: (jobId: string, kind: FollowKind) => void;
}) {
  const today = localToday();
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<PipelineStage | "">("");
  const book = useMemo(() => pipeline(clients, jobs), [clients, jobs]);
  const inStage = stage === "" ? null : new Set(book.stages.find((item) => item.id === stage)?.people.map((person) => person.id) ?? []);
  const [when, setWhen] = useState(dayAfter(today));
  const [said, setSaid] = useState("");
  const rows = useMemo(() => accounts(clients, jobs, today), [clients, jobs, today]);
  const shown = rows.filter((row) => {
    if (inStage && !inStage.has(row.person.id)) return false;
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return true;
    const hay = [row.person.name, row.person.town, row.person.phone, sourceLabel(row.person.source), row.next].join(" ").toLowerCase();
    return words.every((word) => hay.includes(word));
  });
  const open = rows.find((row) => row.person.id === openId) ?? null;
  const onReachPerson = onReach;

  function act(job: Job, action: DayAction) {
    if (action === "book" && !job.depositOn) return steps.onDeposit(job);
    if (action === "text") {
      const person = clients.find((item) => item.id === job.clientId || item.name === job.clientName);
      if (!person) {
        onResult("Add them as a client first.");
        return;
      }
      onReachPerson(person, "text");
      return;
    }
    if (action === "mail") {
      onResult(`The note to ${job.clientName} is ready.`);
      window.location.href = mailtoQuote(handoffOf(job));
      return;
    }
    const saved =
      action === "calendar"
        ? openBook().updateJob(job.id, { onCalendar: true })
        : action === "pay"
          ? openBook().updateJob(job.id, { paidOn: today })
          : action === "done"
            ? openBook().updateJob(job.id, { status: "done" })
            : openBook().updateJob(job.id, { status: "booked", scheduledOn: job.scheduledOn || when || dayAfter(today) });
    if (!saved || "error" in saved) {
      onResult(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    if (action === "book") onRemember("booking", job.clientName, `Booked for ${spokenDate(saved.job.scheduledOn ?? dayAfter(today))}.`, job.clientId, job.id);
    else if (action === "done") onRemember("invoice", job.clientName, `Invoice open for ${formatMoney(job.totalCents)}.`, job.clientId, job.id);
    else if (action === "pay") onRemember("invoice", job.clientName, `Paid ${formatMoney(job.totalCents)}.`, job.clientId, job.id);
    onRefresh();
    if (action === "done") {
      onResult(`${job.clientName} is done.`);
      onDone(saved.job);
    } else if (action === "pay") onResult(`${job.clientName} paid.`);
    else if (action === "calendar") onResult(`The visit for ${job.clientName} is ready for the calendar.`);
    else onResult(`${job.clientName} is booked for ${spokenDate(saved.job.scheduledOn ?? dayAfter(today))}.`);
  }

  function savePhone(job: Job, phone: string) {
    const trimmed = phone.trim();
    if (trimmed === "") {
      onResult("Add a phone number first.");
      return;
    }
    const saved = openBook().updateJob(job.id, { phone: trimmed });
    if (!saved || "error" in saved) {
      onResult(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    const person = clients.find((item) => item.id === saved.job.clientId || item.name === saved.job.clientName);
    if (!person) {
      onResult("Add them as a client first.");
      return;
    }
    onReachPerson(person, "text");
  }

  if (adding) {
    return (
      <ClientForm
        onCancel={() => onAdding(false)}
        onSaved={(person) => {
          onRefresh();
          onAdding(false);
          onOpen(person.id);
          onResult(`Saved ${person.name}.`);
        }}
        onResult={onResult}
        onHome={onHome}
      />
    );
  }

  if (open) {
    const plan = planDay(open.jobs, today);
    const lead = plan.next ? jobs.find((job) => job.id === plan.next?.id) ?? null : null;
    const phone = callUrl(open.person.phone);
    const openDrafts = requests.filter((request) => request.clientId === open.person.id && isOpen(request) && request.draft);
    const sentPhotos = requests.filter((request) => request.clientId === open.person.id && !(isOpen(request) && request.draft));
    const earlier = open.jobs.filter((job) => job.id !== lead?.id);
    return (
      <section className="today banded">
        <div className="back-row">
          <button className="text-btn" type="button" onClick={onBack}>
            Back
          </button>
          <button className="text-btn" type="button" onClick={onHome}>
            Home
          </button>
        </div>
        <h2>{open.person.name}</h2>
        <div className="band">
        <p className="say">{[sourceLabel(open.person.source), open.person.town, open.statusText, open.next].filter(Boolean).join(" · ")}</p>
        <div className="row-actions">
          {phone ? (
            <button className="secondary" type="button" onClick={() => onReach(open.person, "call")}>
              Call
            </button>
          ) : null}
          {open.person.phone.trim() ? (
            <button className="secondary" type="button" onClick={() => onReach(open.person, "text")}>
              Text
            </button>
          ) : null}
          <button className="primary" type="button" onClick={() => onQuote(open.person)}>
            Price a room
          </button>
          <button className="secondary" type="button" onClick={() => onPhotos(open.person)}>
            Their photos
          </button>
        </div>
        </div>
        {openDrafts.length > 0 ? (
          <div className="band">
            {openDrafts.map((request) => (
              <DraftCard
                key={request.id}
                name={open.person.name}
                line={`${request.body || (request.imageIds.length === 1 ? "1 photo" : `${request.imageIds.length} photos`)} · ${spokenDate(request.at.slice(0, 10))}`}
                range={request.draft ? `About ${rangeLine(request.draft)}` : ""}
                people={null}
                onStart={() => onDraft(request.id, "start")}
                onText={() => onDraft(request.id, "text")}
                onTie={() => undefined}
                onDrop={() => onDraft(request.id, "drop")}
              />
            ))}
          </div>
        ) : null}
        <div className="band">
        {(() => {
          const ranged = lead ? requests.find((item) => item.jobId === lead.id && item.draft) : undefined;
          return ranged?.draft ? <p className="note-line">From the photos: {rangePrice(ranged.draft)}.</p> : null;
        })()}
        {lead && plan.next ? (
          <DayRow
            card={plan.next}
            job={lead}
            connections={connections}
            date={lead.scheduledOn || when}
            onDate={setWhen}
            onAct={act}
            onPhone={savePhone}
            onEstimate={steps.onEstimate}
            lead
          />
        ) : (
          <p className="empty">{EMPTY.clientJob}</p>
        )}
        </div>
        <div className="band">
        <form
          className="intake"
          onSubmit={(event) => {
            event.preventDefault();
            const line = said.trim();
            if (line === "") {
              onResult("Write what they said.");
              return;
            }
            onRemember("review", open.person.name, line, open.person.id);
            onRefresh();
            setSaid("");
            onResult(`Saved what ${open.person.name} said.`);
          }}
        >
          <label>
            What they said
            <input
              value={said}
              onChange={(event) => setSaid(event.target.value)}
              aria-label="What they said"
            />
          </label>
          <button className="secondary" type="submit">
            Save the review
          </button>
        </form>
        </div>
        {earlier.length > 0 ? (
          <div className="band">
            <div className="band-rows">
              {earlier.map((job) => (
                <article className="job" key={job.id}>
                  <h3>{job.serviceName}</h3>
                  <p>
                    {jobFace(job).statusText} · {jobFace(job).nextAction}
                    {job.scheduledOn ? ` · ${spokenDate(job.scheduledOn)}` : ""}
                  </p>
                  {(() => {
                    const ranged = requests.find((item) => item.jobId === job.id && item.draft);
                    return ranged?.draft ? <p>From the photos: {rangePrice(ranged.draft)}</p> : null;
                  })()}
                  <strong>{priceLine(job)}</strong>
                </article>
              ))}
            </div>
          </div>
        ) : null}
        {sentPhotos.length > 0 ? (
          <div className="band">
            <p className="step-label">What they sent</p>
            <ul className="biz">
              {sentPhotos.map((request) => (
                <li key={request.id}>
                  <p>
                    {request.body || request.understood || "Photos"} · {spokenDate(request.at.slice(0, 10))} ·{" "}
                    {request.status === "priced" ? "Priced" : request.status === "dropped" ? "Dismissed" : "Tied"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    );
  }

  const stages = book.stages.filter((item) => item.count > 0 || stage === item.id);
  return (
    <section className="today banded">
      <h2>Clients</h2>
      <div className="band">
        <p className="say">
          {book.count === 0 ? EMPTY.clients : `${book.count} in the book. ${bookTotals(jobs).line}.`}
        </p>
      </div>
      <div className="band">
        {stages.length > 0 ? (
          <div className="door-row" role="group" aria-label="Stages">
            {stages.map((item) => (
              <button key={item.id} type="button" aria-pressed={stage === item.id} onClick={() => setStage(stage === item.id ? "" : item.id)}>
                {item.name} {item.count}
              </button>
            ))}
          </div>
        ) : null}
        <label className="find">
          <span className="sr">Find a client</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or town" aria-label="Find a client" />
        </label>
        {shown.length === 0 && rows.length > 0 ? <p className="empty">{EMPTY.clientsSearch}</p> : null}
        {shown.length > 0 ? <div className="band-rows">
      {shown.map((row) => (
        <div className="wait-row" key={row.person.id}>
        <button className="job-open client-row" type="button" onClick={() => onOpen(row.person.id)}>
          {(() => {
            const photoId = row.person.photoIds?.[0] ?? requests.find((item) => item.clientId === row.person.id && item.imageIds[0])?.imageIds[0];
            const url = photoId ? openPhotos().get(photoId) : null;
            return url ? <img className="row-thumb" src={url} alt="" /> : null;
          })()}
          <span>
            <h3>{row.person.name}</h3>
            <p>
              {[
                sourceLabel(row.person.source),
                row.person.town,
                row.statusText,
                row.next,
                (() => {
                  const follow = row.jobs.map((job) => nextFollowUp(job.followUps)).filter((item): item is FollowUp => Boolean(item)).sort((a, b) => a.on.localeCompare(b.on))[0];
                  return follow ? `${followLabel(follow.kind)} ${spokenDate(follow.on)}` : "";
                })(),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </span>
          {(() => {
            const open = row.jobs.filter((job) => !job.paidOn && job.status !== "lead");
            const cents = open.reduce((sum, job) => sum + (job.status === "done" ? owedCents(job) : job.totalCents), 0);
            return cents > 0 ? <strong>{formatMoney(cents)}</strong> : null;
          })()}
        </button>
        {(() => {
          const follow = row.jobs
            .map((job) => ({ job, next: nextFollowUp(job.followUps) }))
            .filter((item): item is { job: (typeof row.jobs)[number]; next: FollowUp } => Boolean(item.next))
            .sort((a, b) => a.next.on.localeCompare(b.next.on))[0];
          if (!follow) return null;
          return (
            <button className="secondary wide" type="button" onClick={() => onFollow(follow.job.id, follow.next.kind)}>
              {followLabel(follow.next.kind)}
            </button>
          );
        })()}
        </div>
      ))}
        </div> : null}
      </div>
      <div className="band">
        <button className="primary today-new" type="button" onClick={() => onAdding(true)}>
          Add a client
        </button>
      </div>
    </section>
  );
}

function ClientForm({
  onCancel,
  onSaved,
  onResult,
  onHome,
}: {
  onCancel: () => void;
  onSaved: (person: Person) => void;
  onResult: (message: string) => void;
  onHome: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [town, setTown] = useState("");
  const [source, setSource] = useState("");
  return (
    <form
      className="today"
      onSubmit={(event) => {
        event.preventDefault();
        const saved = openBook().saveClient({ name, phone, town, source });
        if ("error" in saved) {
          onResult(saved.error);
          return;
        }
        onSaved(saved.person);
      }}
    >
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onCancel}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>Add a client</h2>
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" autoComplete="name" />
      </label>
      <label>
        Phone
        <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel"  />
      </label>
      <label>
        Town
        <input value={town} onChange={(event) => setTown(event.target.value)}  />
      </label>
      <p className="step-label">How they found you</p>
      <div className="chips">
        {LEAD_SOURCES.map((item) => (
          <button key={item.id} type="button" aria-pressed={source === item.id} onClick={() => setSource(source === item.id ? "" : item.id)}>
            {item.name}
          </button>
        ))}
      </div>
      <button className="primary" type="submit">
        Save
      </button>
    </form>
  );
}

function reachPerson(
  person: Person,
  kind: "text" | "call",
  onRemember: (kind: FeedKind, name: string, line: string, clientId?: string, jobId?: string) => void,
  onRefresh: () => void,
) {
  if (!person.reached) {
    openBook().saveClient({
      id: person.id,
      name: person.name,
      phone: person.phone,
      email: person.email,
      town: person.town,
      notes: person.notes,
      source: person.source,
      reached: true,
    });
  }
  onRemember(kind, person.name, kind === "text" ? `Text to ${person.name}.` : `Call with ${person.name}.`, person.id);
  onRefresh();
}

function BusinessHub({
  bookingsLine,
  invoicesLine,
  reviewsLine,
  textsLine,
  showTeam,
  onOpen,
  onBookings,
  onRates,
  onConnections,
  onTax,
  onHome,
  onBack,
  onLegal,
}: {
  bookingsLine: string;
  invoicesLine: string;
  reviewsLine: string;
  textsLine: string;
  showTeam: boolean;
  onOpen: (place: "calendar" | "thread" | "invoice" | "reviews" | "posts" | "team" | "ledger") => void;
  onBookings: () => void;
  onRates: () => void;
  onConnections: () => void;
  onTax: () => void;
  onHome: () => void;
  onBack: () => void;
  onLegal: (kind: "privacy" | "terms") => void;
}) {
  return (
    <section className="today banded">
      <h2>The business</h2>
      <div className="band">
        <h3 className="band-label">Visits</h3>
        <button className="book-row" type="button" onClick={onBookings}>
          <span>
            <strong>Bookings</strong>
            <em>{bookingsLine}</em>
          </span>
        </button>
        <button className="book-row" type="button" onClick={() => onOpen("calendar")}>
          <span>
            <strong>Calendar</strong>
            <em>The month</em>
          </span>
        </button>
      </div>
      <div className="band">
        <h3 className="band-label">Money</h3>
        <button className="book-row" type="button" onClick={() => onOpen("invoice")}>
          <span>
            <strong>Invoices</strong>
            <em>{invoicesLine}</em>
          </span>
        </button>
        <button className="book-row" type="button" onClick={onTax}>
          <span>
            <strong>Tax time export</strong>
            <em>Income, expenses, mileage</em>
          </span>
        </button>
      </div>
      <div className="band">
        <h3 className="band-label">In touch</h3>
        <button className="book-row" type="button" onClick={() => onOpen("thread")}>
          <span>
            <strong>Texts and calls</strong>
            <em>{textsLine}</em>
          </span>
        </button>
        <button className="book-row" type="button" onClick={() => onOpen("posts")}>
          <span>
            <strong>Marketing</strong>
            <em>Post from the book</em>
          </span>
        </button>
        <button className="book-row" type="button" onClick={() => onOpen("reviews")}>
          <span>
            <strong>Reviews</strong>
            <em>{reviewsLine}</em>
          </span>
        </button>
      </div>
      <div className="band">
        <h3 className="band-label">How you work</h3>
        <p className="note-line">{showTeam ? "More than one organizer." : "One organizer."}</p>
      </div>
      <div className="band">
        <h3 className="band-label">Settings</h3>
        {showTeam ? (
          <button className="book-row" type="button" onClick={() => onOpen("team")}>
            <span>
              <strong>Team</strong>
              <em>Pass the visit</em>
            </span>
          </button>
        ) : null}
        <button className="book-row" type="button" onClick={onConnections}>
          <span>
            <strong>Connections</strong>
            <em>Pay, phone, the books</em>
          </span>
        </button>
        <button className="book-row" type="button" onClick={onRates}>
          <span>
            <strong>Rates and settings</strong>
            <em>Your day rate, materials, towns</em>
          </span>
        </button>
        <LegalLinks onPick={onLegal} />
      </div>
    </section>
  );
}

function JobsPanel({
  jobs,
  setJobs,
  connections,
  onUsePace,
  onImported,
  onQuoteAgain,
  onOpenConnections,
  onResult,
  onDone,
  settings,
  onRunSaved,
  crew,
}: {
  jobs: Job[];
  setJobs: Dispatch<SetStateAction<Job[]>>;
  connections: Connections;
  settings: Settings;
  crew: { id: string; name: string }[];
  onRunSaved: () => void;
  onUsePace: (factor: number) => void;
  onImported: () => void;
  onQuoteAgain: (job: Job) => void;
  onOpenConnections: () => void;
  onResult: (message: string) => void;
  onDone: (job: Job) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const shown = jobs.filter((job) => matchesJob(job, query));

  async function patch(id: string, body: Record<string, unknown>) {
    setMessage("");
    try {
      const saved = openBook().updateJob(id, body);
      if (!saved) throw new Error("That job isn't in the book.");
      if ("error" in saved) throw new Error(saved.error);
      setJobs((current) => current.map((job) => (job.id === id ? saved.job : job)));
      if (body.status === "done") {
        onResult(`${saved.job.clientName} is done.`);
        onDone(saved.job);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That change didn't save.");
    }
  }

  function downloadBook() {
    const blob = new Blob([openBook().exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "neatly-os.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("A copy of the book downloaded. Keep that file somewhere besides this phone.");
  }

  async function remove(job: Job) {
    if (!window.confirm(`Remove ${job.clientName} from the book? The price stays gone.`)) return;
    if (!openBook().deleteJob(job.id)) {
      setMessage("That job didn't delete.");
      return;
    }
    setJobs((current) => current.filter((item) => item.id !== job.id));
  }

  return (
    <section className="panel jobs">
      <h2>Bookings</h2>
      <p className="say">{bookTotals(jobs).line}.</p>
      <BookPicture jobs={jobs} />
      <Pace jobs={jobs} onUsePace={onUsePace} />
      <div className="pipeline">
        {JOB_STATUSES.filter((status) => jobs.some((job) => job.status === status.id)).map((status) => (
          <span key={status.id}>
            {status.name} {jobs.filter((job) => job.status === status.id).length}
          </span>
        ))}
      </div>
      <label className="find">
        <span className="sr">Find a job</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Find a job"
        />
      </label>
      {message ? <p className="warn">{message}</p> : null}
      {jobs.length === 0 ? <p className="empty">{EMPTY.bookings}</p> : null}
      {shown.length === 0 && jobs.length > 0 ? <p className="empty">{EMPTY.bookingsSearch}</p> : null}
      {shown.map((job) => {
        const expanded = open === job.id;
        return (
          <article className="job" key={job.id}>
            <button className="job-open" type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : job.id)}>
              <span>
                <h3>{job.clientName}</h3>
                <p>
                  {jobFace(job).statusText} · {jobFace(job).nextAction}
                  {job.serviceName ? ` · ${job.serviceName}` : ""}
                  {job.town ? ` · ${job.town}` : ""}
                  {job.scheduledOn ? ` · ${spokenDate(job.scheduledOn)}` : ""}
                </p>
                {typeof job.laborDays === "number" ? (
                  <p>
                    Quoted {formatDays(job.laborDays)}
                    {typeof job.actualDays === "number" ? ` · took ${formatDays(job.actualDays)}` : ""}
                  </p>
                ) : null}
              </span>
              <strong>{formatMoney(workCents(job))}</strong>
            </button>
            {expanded ? (
              <div>
                <p>
                  {priceLine(job)}. {owedLine(job)}
                  {job.visit
                    ? spaceRanges(job.visit, settings, jobs).map((line) => (
                        <span className="note-line" key={line}>
                          {line}
                        </span>
                      ))
                    : null}
                </p>
                <div className="grid two" style={{ marginTop: 12 }}>
                  <label>
                    Status
                    <select value={job.status} onChange={(event) => void patch(job.id, { status: event.target.value })}>
                      {JOB_STATUSES.map((status) => (
                        <option key={status.id} value={status.id}>
                          {status.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Date
                    <input
                      type="date"
                      defaultValue={job.scheduledOn ?? ""}
                      onChange={(event) => void patch(job.id, { scheduledOn: event.target.value })}
                    />
                  </label>
                  <label>
                    Starts
                    <input type="time" aria-label={`Starts for ${job.clientName}`} value={job.startsAt ?? ""} onChange={(event) => void patch(job.id, { startsAt: event.target.value })} />
                  </label>
                  <label>
                    Ends
                    <input type="time" aria-label={`Ends for ${job.clientName}`} value={job.endsAt ?? ""} onChange={(event) => void patch(job.id, { endsAt: event.target.value })} />
                  </label>
                </div>
                {job.status === "done" || job.status === "tune_up" ? (
                  <div className="stepper visit-step">
                    <button
                      type="button"
                      aria-label="Shorter than that"
                      onClick={() => void patch(job.id, { actualDays: Math.max(0.25, (job.actualDays ?? job.laborDays ?? 1) - 0.25) })}
                    >
                      −
                    </button>
                    <strong>{typeof job.actualDays === "number" ? formatDays(job.actualDays) : "—"}</strong>
                    <button
                      type="button"
                      aria-label="Longer than that"
                      onClick={() => void patch(job.id, { actualDays: Math.min(20, (job.actualDays ?? job.laborDays ?? 1) + 0.25) })}
                    >
                      +
                    </button>
                    <span>it took{typeof job.laborDays === "number" ? `, quoted at ${formatDays(job.laborDays)}` : ""}</span>
                  </div>
                ) : null}
                <label style={{ marginTop: 12 }}>
                  Notes
                  <textarea
                    defaultValue={job.notes}
                    onBlur={(event) => {
                      if (event.target.value !== job.notes) void patch(job.id, { notes: event.target.value });
                    }}
                  />
                </label>
                {job.lines.length > 0 ? (
                  <details className="fold">
                    <summary>How the number was made</summary>
                    <ul className="lines">
                      {job.lines.map((line) => (
                        <li key={`${line.label}-${line.detail}`}>
                          <strong>{line.label}</strong>
                          {line.detail ? ` — ${line.detail}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
                {job.spoken.length > 0 ? (
                  <ol className="spoken">
                    {job.spoken.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                ) : null}
                {job.calendarNote ? <p className="note">{job.calendarNote}</p> : null}
                <InstallList
                  status={job.status}
                  spaceIds={job.visit?.spaceIds ?? []}
                  checklist={job.checklist}
                  startedAt={job.startedAt}
                  assigneeId={job.assigneeId}
                  crew={crew}
                  onChange={(body) => void patch(job.id, body)}
                />
                <PlanPanel job={job} settings={settings} onSaved={onRunSaved} />
                <ProductRunPanel job={job} settings={settings} today={localToday()} onSaved={onRunSaved} />
                <div className="row-actions">
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(job.spoken.join("\n"))}
                  >
                    Copy what to say
                  </button>
                  {job.visit ? (
                    <button className="secondary" type="button" onClick={() => onQuoteAgain(job)}>
                      Price this again
                    </button>
                  ) : null}
                </div>
                <details className="fold">
                  <summary>Send this</summary>
                <ToolLinks
                  jobId={job.id}
                  connections={connections}
                  supplies={suppliesFromLines(job.lines).map((item) => ({ name: item.name, qty: item.qty }))}
                  onOpenConnections={onOpenConnections}
                  handoff={{
                    clientName: job.clientName,
                    email: job.email,
                    phone: job.phone,
                    town: job.town,
                    serviceName: job.serviceName,
                    scheduledOn: job.scheduledOn ?? "",
                    spoken: job.spoken,
                    totalCents: job.totalCents,
                    businessName: openBook().load().settings.businessName,
                  }}
                />
                </details>
                <div className="job-remove">
                  <button className="text-btn" type="button" onClick={() => void remove(job)}>
                    Remove this job
                  </button>
                </div>
              </div>
            ) : null}
          </article>
        );
      })}
      <details className="fold backup">
        <summary>Share or keep a copy</summary>
        <p className="note">
          Sharing uploads this book to the Neatly OS server: client names, phone numbers, emails, jobs, and pay handles. Passwords stay on this phone. Only a phone with the full code can open the copy.
        </p>
        <div className="row-actions">
          <button
            className="secondary"
            type="button"
            onClick={() => {
              const code = openBook().beginShare();
              void fetch("/api/share", {
                method: "POST",
                headers: { "content-type": "application/json", accept: "application/json" },
                body: JSON.stringify({ code, shelf: stripSharedShelf(openBook().exportJson()) }),
              })
                .then(async (response) => {
                  const body = (await response.json().catch(() => null)) as { shelf?: string; error?: string } | null;
                  if (!response.ok || typeof body?.shelf !== "string") {
                    setMessage(body?.error ?? "That didn't share. The code is saved on this phone.");
                    return;
                  }
                  openBook().applyRemote(body.shelf);
                  onImported();
                  setMessage(`Uploaded names, phones, emails, jobs, and pay handles. Other phones open them with ${code}.`);
                })
                .catch(() => setMessage("Offline. The code is saved. Send the book when you're back."));
            }}
          >
            Share with another phone
          </button>
          <button className="secondary" type="button" onClick={downloadBook}>
            Keep a copy
          </button>
          <label className="secondary file-btn">
            Bring a copy back
            <input
              type="file"
              accept="application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void file.text().then((raw) => {
                  const brought = openBook().importJson(raw);
                  if ("error" in brought) {
                    setMessage(brought.error);
                    return;
                  }
                  onImported();
                });
              }}
            />
          </label>
        </div>
      </details>
    </section>
  );
}

function ToolLinks({
  jobId,
  handoff,
  connections,
  supplies,
  onOpenConnections,
}: {
  jobId: string;
  handoff: Handoff;
  connections: Connections;
  supplies: { name: string; qty: number }[];
  onOpenConnections: () => void;
}) {
  const [message, setMessage] = useState("");
  const file = icsForQuote(handoff);
  const google = googleCalendarUrl(handoff);
  const pay = payAskFor(connections, handoff, jobId);
  const payAccounts = usePayAccounts();
  const books = booksMailto(connections, handoff);
  const shops = supplyLinks(supplies);
  const clientTool = CLIENT_TOOLS.find((tool) => tool.id === connections.clientTool)?.name ?? "HoneyBook";

  function downloadCalendar() {
    if (!file) {
      setMessage("Add a date first. Then the visit can go on the calendar.");
      return;
    }
    const blob = new Blob([file.body], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.filename;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Calendar file downloaded. Open it to add the visit.");
  }

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(clientBrief(handoff));
      setMessage(`Copied. Paste it into a new ${clientTool} project.`);
    } catch {
      setMessage("The brief didn't copy. You can still open the tool.");
    }
  }

  return (
    <div className="tools">
      {clientBusinessName(handoff.businessName) ? null : (
        <p className="note-line">Your business name isn't set, so the email goes out with no name on it. Add it under Your rates.</p>
      )}
      <div className="row-actions">
        <a className="secondary" href={mailtoQuote(handoff)}>
          Send an email
        </a>
        <button
          className="secondary"
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(handoff.spoken.join("\n"));
            setMessage(`Copied. The text stays in ${PRODUCT_NAME}.`);
          }}
        >
          Copy a text
        </button>
        {google ? (
          <a className="secondary" href={google} target="_blank" rel="noopener noreferrer">
            Google Calendar
          </a>
        ) : (
          <button className="secondary" type="button" onClick={() => setMessage("Add a date first. Then it can go on Google Calendar.")}>
            Google Calendar
          </button>
        )}
        <button className="secondary" type="button" onClick={downloadCalendar}>
          This phone
        </button>
        {canAsk(pay, payAccounts.status) ? (
          <PayButton ask={pay} className="secondary">
            Ask them to pay {formatMoney(handoff.totalCents)}
          </PayButton>
        ) : (
          <button className="secondary" type="button" onClick={onOpenConnections}>
            Set up pay
          </button>
        )}
        {books ? (
          <a className="secondary" href={books}>
            Send to the books
          </a>
        ) : (
          <button className="secondary" type="button" onClick={onOpenConnections}>
            Add bookkeeper
          </button>
        )}
        <a className="secondary" href={clientHome(connections)} target="_blank" rel="noopener noreferrer">
          Open {clientTool}
        </a>
        <button className="secondary" type="button" onClick={() => void copyBrief()}>
          Copy the brief
        </button>
      </div>
      {shops.length > 0 ? (
        <ul className="shops">
          {shops.map((item) => (
            <li key={item.name}>
              <span>
                {item.name}
                {item.qty > 1 ? `, ${item.qty}` : ""}
              </span>
              <a href={item.containerStore} target="_blank" rel="noopener noreferrer">
                Container Store
              </a>
              <a href={item.amazon} target="_blank" rel="noopener noreferrer">
                Amazon
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {message ? <p className="empty">{message}</p> : null}
    </div>
  );
}

function BookPicture({ jobs }: { jobs: Job[] }) {
  if (jobs.length === 0) return null;
  const picture = deskPicture(jobs, todayIso());
  return (
    <div className="picture">
      {picture.next ? (
        <p>
          Next, {picture.next.clientName}, {picture.next.serviceName}, {spokenDate(picture.next.scheduledOn ?? "")}.
        </p>
      ) : (
        <p>No visit on the calendar yet.</p>
      )}
    </div>
  );
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function ConnectionsPanel({
  connections,
  jobs,
  onSaved,
  onMatch,
}: {
  connections: Connections;
  jobs: Job[];
  onSaved: (connections: Connections) => void;
  onMatch: (match: DepositMatch) => void;
}) {
  const [draft, setDraft] = useState(connections);
  const [message, setMessage] = useState("");
  const [booksNote, setBooksNote] = useState("");
  const tools = useToolStatus();
  const clientName = CLIENT_TOOLS.find((tool) => tool.id === draft.clientTool)?.name ?? "HoneyBook";

  useEffect(() => {
    setDraft(connections);
  }, [connections]);

  function save(event: React.FormEvent) {
    event.preventDefault();
    const saved = openBook().saveConnections(draft);
    if ("error" in saved) {
      setMessage(saved.error);
      return;
    }
    onSaved(saved);
    setDraft(saved);
    setBooksNote("");
    setMessage("Saved. A job can open those tools with the price filled in.");
  }

  function downloadBooks() {
    const blob = new Blob([booksCsv(jobs)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "neatly-os-books.csv";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("");
    setBooksNote(
      jobs.length === 0
        ? "Downloaded. The file has the column names. Saved jobs fill the rows."
        : "Downloaded. QuickBooks or Wave can open it.",
    );
  }

  return (
    <form className="panel rates" onSubmit={save}>
      <h2>Connections</h2>
      <p className="lede">
        {PRODUCT_NAME} stays where you price the work. These open the other tools with the job already filled in. No password is stored here. An account you connect signs in on its own site, and its key stays on {PRODUCT_NAME}&apos;s server, never on this phone.
      </p>

      {LEAD_SECTIONS.map((section) => (
        <section className="connect" key={section}>
          <h3>{section}</h3>
          {section === "Phone" ? <p>Quo is the business number. Call and text on a job still open this phone.</p> : null}
          {section === "Calendar" ? <p>Sign in, or keep opening the calendar on this phone from a job.</p> : null}
          {section === "Mail" ? <p>Sign in, or keep opening mail from a job.</p> : null}
          <ToolList section={section} phase={tools.phase} status={tools.status} refresh={tools.refresh} />
        </section>
      ))}

      <section className="connect">
        <h3>Pay</h3>
        <p>
          Venmo and Cash App request the exact total. Stripe and Square can sign in and make a link for each job, or open the link you paste. Chime
          shares your $ChimeSign.
        </p>
        <ToolList section="Pay" phase={tools.phase} status={tools.status} refresh={tools.refresh} />
        <div className="chips" role="group" aria-label="How they pay">
          {PAY_TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              aria-pressed={draft.payWith === tool.id}
              onClick={() => setDraft({ ...draft, payWith: draft.payWith === tool.id ? "" : tool.id })}
            >
              {tool.name}
            </button>
          ))}
        </div>
        {draft.payWith === "venmo" ? (
          <label>
            Venmo username
            <input
              value={draft.venmo}
              onChange={(event) => setDraft({ ...draft, venmo: event.target.value })}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </label>
        ) : null}
        {draft.payWith === "cash" ? (
          <label>
            Cash App tag
            <input
              value={draft.cashTag}
              onChange={(event) => setDraft({ ...draft, cashTag: event.target.value })}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </label>
        ) : null}
        {draft.payWith === "stripe" ? <PayAccountRow provider="stripe" name="Stripe" /> : null}
        {draft.payWith === "square" ? <PayAccountRow provider="square" name="Square" /> : null}
        {draft.payWith === "stripe" ? (
          <label>
            Stripe payment link
            <input
              value={draft.stripeLink}
              onChange={(event) => setDraft({ ...draft, stripeLink: event.target.value })}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </label>
        ) : null}
        {draft.payWith === "square" ? (
          <label>
            Square link
            <input
              value={draft.squareLink}
              onChange={(event) => setDraft({ ...draft, squareLink: event.target.value })}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </label>
        ) : null}
        {draft.payWith === "chime" ? (
          <>
            <label>
              Your $ChimeSign
              <input
                value={draft.chimeSign}
                onChange={(event) => setDraft({ ...draft, chimeSign: event.target.value })}
                autoCapitalize="none"
                autoCorrect="off"
              />
            </label>
            <p className="note-line">
              Chime has no business account, payment link, or sign-in for apps. Its API is for approved partners only. {PRODUCT_NAME} sends your
              $ChimeSign, the amount, and a link to Chime Pay Anyone. Only a client with a Chime account can pay it, so keep a second way to pay
              for everyone else. To see Chime deposits, connect your Chime bank account below.
            </p>
          </>
        ) : null}
      </section>

      <BankRow jobs={jobs} today={todayIso()} onMatch={onMatch} />

      <section className="connect">
        <h3>Books</h3>
        <p>Sign in to QuickBooks Online, Xero, FreshBooks, or Wave, or download the file. One job can still go to your bookkeeper. Signing in does not send an invoice yet.</p>
        <ToolList section="Books" phase={tools.phase} status={tools.status} refresh={tools.refresh} />
        <label>
          Bookkeeper email
          <input
            type="email"
            value={draft.bookkeeperEmail}
            onChange={(event) => setDraft({ ...draft, bookkeeperEmail: event.target.value })}
            autoComplete="email"
          />
        </label>
        <div className="row-actions">
          <button className="secondary" type="button" onClick={downloadBooks}>
            Download the books file
          </button>
        </div>
        {booksNote ? <p className="note">{booksNote}</p> : null}
      </section>

      <section className="connect">
        <h3>Clients</h3>
        <p>HoneyBook or Dubsado opens, and the brief is ready to paste into a new project.</p>
        <ToolList section="Clients" phase={tools.phase} status={tools.status} refresh={tools.refresh} />
        <div className="chips" role="group" aria-label="Client tool">
          {CLIENT_TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              aria-pressed={draft.clientTool === tool.id}
              onClick={() => setDraft({ ...draft, clientTool: tool.id, clientUrl: "" })}
            >
              {tool.name}
            </button>
          ))}
        </div>
        <label>
          {clientName} address
          <input
            value={draft.clientUrl}
            onChange={(event) => setDraft({ ...draft, clientUrl: event.target.value })}
            placeholder={clientHome({ ...draft, clientUrl: "" })}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </label>
      </section>

      {LATER_SECTIONS.map((section) => (
        <section className="connect" key={section}>
          <h3>{section}</h3>
          {section === "Resale" ? <p>eBay can sign in. Pickup charities have no API, so they are not listed here.</p> : null}
          <ToolList section={section} phase={tools.phase} status={tools.status} refresh={tools.refresh} />
        </section>
      ))}

      <section className="connect">
        <h3>Supplies</h3>
        <p>Ready. Container Store and Amazon open from the bins and labels on a quote.</p>
      </section>

      {message ? <p className="note">{message}</p> : null}
      <button className="primary" type="submit">
        Save connections
      </button>
    </form>
  );
}

function RatesPanel({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: (settings: Settings) => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [towns, setTowns] = useState(settings.serviceTowns.join("\n"));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [hourlyText, setHourlyText] = useState<string | null>(null);
  const hours = draft.hoursPerDay || HOURS_PER_DAY;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const next: Settings = {
      ...draft,
      serviceTowns: towns.split("\n"),
    };
    try {
      const saved = openBook().saveSettings(next);
      if ("error" in saved) throw new Error(saved.error);
      setSettings(saved);
      setDraft(saved);
      setTowns(saved.serviceTowns.join("\n"));
      setMessage("Rates saved. New quotes use them. Jobs already in the book keep the price you gave.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Rates didn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel rates" onSubmit={(event) => void save(event)}>
      <h2>Your rates</h2>
      <p className="lede">
        {EMPTY.rates}
      </p>
      <div className="grid two" style={{ marginTop: 16 }}>
        <label>
          Your business name
          <input
            value={draft.businessName}
            placeholder="Clients see this on quotes and invoices"
            autoComplete="organization"
            onChange={(event) => setDraft({ ...draft, businessName: event.target.value })}
          />
        </label>
        <label>
          Day rate, $
          <input
            inputMode="decimal"
            value={draft.dayRateCents / 100}
            onChange={(event) => {
              setHourlyText(null);
              setDraft({ ...draft, dayRateCents: Math.round(Number(event.target.value || 0) * 100) });
            }}
          />
        </label>
        <label>
          Hourly, $
          <input
            inputMode="decimal"
            value={hourlyText ?? String(hourlyCents(draft, hours) / 100)}
            onChange={(event) => {
              setHourlyText(event.target.value);
              const hourly = Math.round(Number(event.target.value || 0) * 100);
              setDraft({ ...draft, dayRateCents: dayRateFromHourly(hourly, hours) });
            }}
            onBlur={() => setHourlyText(null)}
          />
        </label>
        <label>
          Hours in your day
          <input
            inputMode="decimal"
            value={draft.hoursPerDay}
            onChange={(event) => {
              setHourlyText(null);
              setDraft({ ...draft, hoursPerDay: Number(event.target.value || 0) });
            }}
          />
        </label>
        <p className="note-line" style={{ gridColumn: "1 / -1", margin: 0 }}>
          {formatMoney(draft.dayRateCents)} a day is {formatMoney(hourlyCents(draft, hours))} an hour over {hours} hours. A quote is days × your day rate.
        </p>
        <label>
          Round labor up to
          <select
            value={draft.roundToCents}
            onChange={(event) => setDraft({ ...draft, roundToCents: Number(event.target.value) })}
          >
            <option value={2500}>the next $25</option>
            <option value={500}>the next $5</option>
            <option value={100}>the next $1</option>
            <option value={0}>don't round</option>
          </select>
        </label>
        <label>
          Material markup, %
          <input
            inputMode="decimal"
            value={draft.binMarkupBps / 100}
            onChange={(event) => setDraft({ ...draft, binMarkupBps: Math.round(Number(event.target.value || 0) * 100) })}
          />
        </label>
        <label>
          Travel fee outside your towns, $
          <input
            inputMode="decimal"
            value={draft.travelFeeCents / 100}
            onChange={(event) => setDraft({ ...draft, travelFeeCents: Math.round(Number(event.target.value || 0) * 100) })}
          />
        </label>
        <label>
          Towns with no travel fee
          <textarea value={towns} onChange={(event) => setTowns(event.target.value)} />
        </label>
      </div>
      <h2 style={{ marginTop: 22 }}>What materials cost you</h2>
      <p className="empty">{EMPTY.materials}</p>
      <div className="materials">
        {MATERIALS.map((item) => (
          <label className="cost-line" key={item.id}>
            <span>
              {item.name}
              <span className="unit">{item.unit}</span>
            </span>
            <input
              aria-label={`${item.name} cost`}
              inputMode="decimal"
              value={(draft.materialCosts[item.id] ?? item.defaultCents) / 100}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  materialCosts: {
                    ...draft.materialCosts,
                    [item.id]: Math.max(0, Math.round(Number(event.target.value || 0) * 100)),
                  },
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="checks" style={{ marginTop: 16 }}>
        <label>
          <input
            type="checkbox"
            checked={draft.halfDayMinimum}
            onChange={(event) => setDraft({ ...draft, halfDayMinimum: event.target.checked })}
          />
          <span>A visit is at least half a day.</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.donationsSameDay}
            onChange={(event) => setDraft({ ...draft, donationsSameDay: event.target.checked })}
          />
          <span>Donations leave the same day. Say so on the quote.</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.comebackIncluded}
            onChange={(event) => setDraft({ ...draft, comebackIncluded: event.target.checked })}
          />
          <span>If it doesn't hold, one return visit is included.</span>
        </label>
      </div>
      {message ? <p className="note">{message}</p> : null}
      <div className="row-actions rates-save">
        <button className="primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save rates"}
        </button>
      </div>
    </form>
  );
}

function toInput(draft: Draft): QuoteInput {
  return {
    service: draft.service,
    spaceIds: draft.spaceIds,
    rooms: draft.rooms,
    condition: draft.condition,
    materials: draft.materials,
    ownedCreditCents: draft.ownedCreditCents,
    town: draft.town,
    ...(draft.tasks?.includes("donate") ? { donate: true } : {}),
    ...(draft.colorOrder ? { colorOrder: true } : {}),
    ...(draft.organizers && draft.organizers > 1 ? { organizers: draft.organizers } : {}),
  };
}

function updateMaterial(
  setDraft: Dispatch<SetStateAction<Draft>>,
  index: number,
  patch: Partial<MaterialLine>,
) {
  setDraft((current) => ({
    ...current,
    materials: current.materials.map((line, i) => (i === index ? { ...line, ...patch } : line)),
  }));
}

function changeMaterialQty(
  setDraft: Dispatch<SetStateAction<Draft>>,
  onEdit: () => void,
  index: number,
  qty: number,
) {
  onEdit();
  setDraft((current) => ({
    ...current,
    materials:
      qty <= 0
        ? current.materials.filter((_, i) => i !== index)
        : current.materials.map((line, i) => (i === index ? { ...line, qty } : line)),
  }));
}

function sameVisit(draft: Draft, job: Job): boolean {
  const visit = job.visit;
  if (!visit) return false;
  return (
    draft.service === visit.service &&
    draft.condition === visit.condition &&
    draft.rooms === visit.rooms &&
    draft.spaceIds.join(",") === visit.spaceIds.join(",") &&
    draft.town.trim().toLowerCase() === job.town.trim().toLowerCase()
  );
}

function visitPhrase(job: Job): string {
  const visit = job.visit;
  if (!visit) return job.serviceName;
  const where =
    visit.service === "whole-home" || visit.service === "move-in"
      ? `${visit.rooms} rooms`
      : visit.service === "dorm"
        ? "the dorm"
        : visit.spaceIds
            .map((id) => {
              const space = SPACES.find((item) => item.id === id);
              return space ? (space.id === "kitchen" ? "Kitchen" : space.name) : id;
            })
            .join(", ") || job.serviceName;
  const fullness = CONDITIONS.find((condition) => condition.id === visit.condition)?.name.toLowerCase() ?? "";
  return `${where}, ${fullness}, ${formatMoney(job.laborCents)}`;
}

function quoteMark(draft: Draft): string {
  return JSON.stringify({
    clientName: draft.clientName.trim(),
    service: draft.service,
    spaceIds: draft.spaceIds,
    rooms: draft.rooms,
    condition: draft.condition,
    town: draft.town.trim(),
    materials: draft.materials,
    ownedCreditCents: draft.ownedCreditCents,
    tasks: draft.tasks ?? null,
    scheduledOn: draft.scheduledOn,
    notes: draft.notes,
    phone: draft.phone,
    email: draft.email,
  });
}

function HowLong({
  job,
  days,
  onDays,
  onSave,
  onSkip,
}: {
  job: Job;
  days: number;
  onDays: (days: number) => void;
  onSave: () => void;
  onSkip: () => void;
}) {
  const span = spokenSpan(job.startsAt, job.endsAt);
  const booked = [
    typeof job.laborDays === "number" ? `Quoted at ${formatDays(job.laborDays)}.` : "",
    span ? `Booked ${span}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <section className="note" aria-label={`How long ${job.clientName}'s visit took`}>
      <p style={{ margin: 0 }}>How long did it take?</p>
      <div className="stepper visit-step">
        <button type="button" aria-label="Shorter than that" onClick={() => onDays(Math.max(0.25, days - 0.25))}>
          −
        </button>
        <strong>{formatDays(days)}</strong>
        <button type="button" aria-label="Longer than that" onClick={() => onDays(Math.min(20, days + 0.25))}>
          +
        </button>
      </div>
      {booked ? <p className="note-line">{booked}</p> : null}
      <div className="row-actions">
        <button className="primary" type="button" onClick={onSave}>
          That's it
        </button>
        <button className="secondary" type="button" onClick={onSkip}>
          Not now
        </button>
      </div>
    </section>
  );
}

function Pace({ jobs, onUsePace }: { jobs: Job[]; onUsePace: (factor: number) => void }) {
  const pace = paceFromJobs(jobs);
  const counted = jobs.filter(
    (job) => typeof job.actualDays === "number" && typeof job.laborDays === "number" && job.laborDays > 0,
  ).length;
  if (pace === null) return <p className="empty">When a job is done, enter how long it took.</p>;
  const remaining = 3 - counted;
  return (
    <p className="promise">
      Finished work took {pace}× the quote.{" "}
      {counted >= 3 ? (
        <button className="text-btn" type="button" onClick={() => onUsePace(pace)}>
          Use this next time
        </button>
      ) : (
        <span>
          {remaining} more finished {remaining === 1 ? "job" : "jobs"}, then the next quote can use it.
        </span>
      )}
    </p>
  );
}

/** ref is the job id, so a pay link never carries the client's name. */
function payAskFor(connections: Connections, handoff: Handoff, ref: string): PayAsk {
  const href = paymentUrl(connections, handoff);
  const provider = connections.payWith === "stripe" || connections.payWith === "square" ? connections.payWith : null;
  return {
    href,
    note: href ? null : payInstruction(connections, handoff.totalCents),
    mint: provider ? { provider, ref, cents: Math.round(handoff.totalCents), label: handoff.serviceName } : null,
  };
}

async function sendJson<T>(url: string, payload: unknown): Promise<T> {
  const online = typeof navigator === "undefined" || navigator.onLine;
  if (!online && typeof window !== "undefined") window.dispatchEvent(new Event("sortlight-offline"));
  return networkOutbox.send(url, JSON.stringify(payload), online) as Promise<T>;
}
