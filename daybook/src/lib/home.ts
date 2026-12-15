// The home screen is the business, read from the book. The next step is chosen here.

import type { BookMessage, FeedItem } from "./book";
import { sourceLabel, type Person } from "./clients";
import { googleCalendarUrl, spokenDate } from "./connections";
import { spokenSpan } from "./when";
import { planDay, type DayAction } from "./day";
import { invoiceNumber } from "./invoice";
import { deskPosts, revealPair, type DeskPost } from "./posts";
import { daysSinceSent, staleWaitingCents } from "./estimate";
import { formatMoney, SPACES } from "./pricing";
import { latestThreads } from "./thread";
import { RANGE_LABEL, isOpen, rangePrice, type Request } from "./capture";
import { bookTotals, owedCents, owedLine, workCents } from "./money";
import { inThisWeek, isBooked, isFinished, isQuote, isVisit, jobFace, stateOf, weekWindow } from "./jobstate";

const WRITTEN = new Set(["instagram", "facebook", "text", "google"]);

export type HomeJob = {
  id: string;
  clientName: string;
  clientId?: string;
  phone: string;
  email: string;
  town: string;
  serviceName: string;
  status: string;
  totalCents: number;
  scheduledOn: string | null;
  sentAt?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  notes: string;
  spoken: string[];
  onCalendar?: boolean;
  paidOn?: string | null;
  visit?: { spaceIds: string[] };
  depositOn?: string | null;
  nudge?: boolean;
  invoiceNo?: number | null;
  laborCents?: number;
  materialsCents?: number;
  travelCents?: number;
  /** First name of the helper going, when it isn't her. */
  helperName?: string;
  checklist?: { afterId?: string }[];
};

export type HomeNext = {
  line: string;
  why: string;
  label: string;
  action: DayAction;
  jobId: string | null;
  clientId: string | null;
  href: string | null;
};

export type HomeRecord = {
  id: string;
  name: string;
  line: string;
  money: string;
  place: "calendar" | "thread" | "invoice" | "estimate" | "lead";
  openId: string;
  /** Where the work stands and what comes next, both worded by jobFace. */
  status?: string;
  next?: string;
  /** Days since the estimate went out, for coloring the row. */
  ageDays?: number;
  /** The helper going, when it isn't her. */
  who?: string;
};

export type HomeDraft = {
  id: string;
  clientId: string | null;
  name: string;
  line: string;
  range: string;
  label: string;
  signed: boolean;
};

export type HomeCommand = {
  next: HomeNext | null;
  drafts: HomeDraft[];
  due: string;
  /** Lead jobs from photos she saved, newest first. */
  fresh: HomeRecord[];
  /** Booked visits in the next seven days. */
  week: HomeRecord[];
  /** Booked visits after this week. */
  later: number;
  /** Estimates out and invoices open: the ball is in the client's court. */
  waiting: HomeRecord[];
  /** Dollars in quotes waiting more than three days. Empty when none. */
  staleWaiting: string;
  book: HomeRecord[];
  calendar: { id: string; name: string; when: string; detail: string }[];
  inbox: { id: string; name: string; kind: "text" | "call"; line: string; reply: string; clientId: string }[];
  history: { id: string; name: string; when: string; detail: string; state: string }[];
  invoices: { id: string; name: string; amount: string; detail: string; paid: boolean; text: string }[];
  financing: { id: string; name: string; amount: string; plan: string; text: string } | null;
  estimate: { id: string; name: string; amount: string; from: string; detail: string } | null;
  posts: DeskPost[];
  social: { name: string; where: string; line: string } | null;
  review: { name: string; line: string; ask: string } | null;
};

function room(job: HomeJob): string {
  const id = job.visit?.spaceIds[0];
  return SPACES.find((space) => space.id === id)?.name ?? "";
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "there";
}

/** The Next card in a sentence. Today says the same words. */
export function lineFor(action: DayAction, name: string, lead: boolean, label: string): string {
  if (action === "calendar") return `Put ${name} on Google Calendar.`;
  if (action === "call") return label === "Add a phone" ? `Add a phone for ${name}.` : `Call ${name}.`;
  if (action === "price") return lead ? `Start ${name}'s estimate.` : `Price a room for ${name}.`;
  if (action === "send") return `Send ${name} the estimate.`;
  if (action === "nudge") return `Nudge ${name} about the estimate.`;
  if (action === "deposit") return `Half holds the day for ${name}.`;
  if (action === "schedule") return `Pick a date for ${name}.`;
  if (action === "done") return `Finish ${name}'s visit.`;
  if (action === "review") return `Ask ${name} for a review.`;
  if (action === "rebook") return `Offer ${name} a Reset.`;
  return `Next is ${name}.`;
}

function whyFor(action: DayAction, name: string, when: string): string {
  if (action === "calendar") return `${name} is booked for ${when} on your in-app calendar. It is not on Google Calendar yet.`;
  if (action === "call") return `${name} has not been called.`;
  if (action === "send") return `${name} has a price that hasn't gone out.`;
  if (action === "nudge") return `${name} hasn't answered the estimate.`;
  if (action === "deposit") return `${name} has a price. The day waits on the deposit.`;
  if (action === "schedule") return `${name} said yes. No date yet.`;
  if (action === "pay") return `${name} is finished and the invoice is still open.`;
  if (action === "done") return `${name}'s visit is ${when === "No date" ? "today" : when}.`;
  if (action === "price") return `${name} is waiting for a price.`;
  if (action === "text") return `${name} is already on the calendar.`;
  return `${name} is next.`;
}

export function commandCenter(
  jobs: readonly HomeJob[],
  clients: readonly Person[],
  today: string,
  feed: readonly FeedItem[] = [],
  messages: readonly BookMessage[] = [],
  requests: readonly Request[] = [],
  business = "",
): HomeCommand {
  const leads = clients.map((person) => ({
    id: person.id,
    name: person.name,
    phone: person.phone,
    town: person.town,
    from: sourceLabel(person.source),
    reached: person.reached,
  }));
  const plan = planDay(jobs, today, leads);
  const nextJob = plan.next?.kind === "job" ? jobs.find((job) => job.id === plan.next?.id) ?? null : null;
  const next: HomeNext | null = plan.next
    ? {
        line:
          plan.next.action === "pay"
            ? nextJob
              ? owedLine(nextJob)
              : `${plan.next.clientName} still owes ${formatMoney(plan.next.cents)}.`
            : lineFor(plan.next.action ?? "text", plan.next.clientName, nextJob ? stateOf(nextJob) === "lead" : false, plan.next.label),
        why: (nextJob?.helperName ? `${nextJob.helperName} has this visit. ` : "") + whyFor(plan.next.action ?? "text", plan.next.clientName, plan.next.when),
        label: plan.next.label,
        action: plan.next.action ?? "text",
        jobId: nextJob?.id ?? null,
        clientId: plan.next.kind === "lead" ? plan.next.id : nextJob?.clientId ?? null,
        href:
          plan.next.action === "calendar" && nextJob?.scheduledOn
            ? googleCalendarUrl({
                clientName: nextJob.clientName,
                email: nextJob.email,
                phone: nextJob.phone,
                town: nextJob.town,
                serviceName: nextJob.serviceName,
                scheduledOn: nextJob.scheduledOn,
                spoken: nextJob.spoken,
                totalCents: nextJob.totalCents,
              })
            : null,
      }
    : null;
  if (next && next.action === "calendar" && nextJob?.helperName && nextJob.scheduledOn) {
    const helper = nextJob.helperName.split(/\s+/)[0] || nextJob.helperName;
    next.line = `${nextJob.clientName} is booked for ${spokenDate(nextJob.scheduledOn)} with ${helper}. Add it to Google Calendar so ${helper} sees it.`;
    next.why = "It is on your in-app calendar. It is not on Google Calendar yet.";
    next.label = "Add to Google Calendar";
  }

  const drafts: HomeDraft[] = requests
    .filter((request) => isOpen(request) && !jobs.some((job) => job.id === request.jobId) && (request.draft || !request.clientId))
    .map((request) => {
      const person = clients.find((item) => item.id === request.clientId);
      const photos = request.imageIds.length;
      const sent = photos > 0 ? `${photos} ${photos === 1 ? "photo" : "photos"}` : "their words";
      return {
        id: request.id,
        clientId: person?.id ?? null,
        name: person?.name ?? "Not tied to a client yet",
        line: request.draft ? `${capital(request.draft.room)} from ${sent}.` : request.understood || `From ${sent}.`,
        range: request.draft ? `About ${rangePrice(request.draft)}` : "",
        label: RANGE_LABEL,
        signed: Boolean(request.rangeSignedAt),
      };
    });
  const shown = next?.clientId ? requests.find((request) => isOpen(request) && request.draft && request.clientId === next.clientId) : undefined;
  const sender = clients.find((person) => person.id === shown?.clientId);
  if (next && shown?.draft && sender) {
    next.why = `From ${firstName(sender.name)}'s photos, the ${shown.draft.room} is about ${rangePrice(shown.draft)}. Confirm at the walkthrough.`;
  }

  const calendar = jobs
    .filter((job) => isVisit(job) && (job.scheduledOn ?? "") >= today)
    .slice()
    .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""))
    .map((job) => ({
      id: job.id,
      name: job.clientName,
      when: visitWhen(job),
      detail: [room(job), job.town].filter(Boolean).join(" · "),
    }));

  const logged = feed.flatMap((item) => {
    if (item.kind !== "text" && item.kind !== "call") return [];
    const kind = item.kind;
    return [
      {
        id: item.id,
        clientId: item.clientId,
        name: item.name,
        kind,
        line: item.line,
        reply: `Hi ${firstName(item.name)}, I can help with that. What day works?`,
      },
    ];
  });
  const fromThreads = latestThreads(messages).map((message) => ({
    id: message.id,
    clientId: message.clientId,
    name: message.name,
    kind: message.kind,
    line: message.body,
    reply: `Hi ${firstName(message.name)}, I can help with that. What day works?`,
  }));
  const seen = new Set([...fromThreads, ...logged].map((item) => item.clientId).filter((id) => id !== ""));
  const inbox = [
    ...fromThreads,
    ...logged.filter((item) => !item.clientId || !fromThreads.some((row) => row.clientId === item.clientId)),
    ...clients
      .filter((person) => !person.reached && person.phone.trim() !== "" && !seen.has(person.id))
      .map((person) => {
        const kind = WRITTEN.has(person.source) ? "text" : "call";
        return {
          id: person.id,
          clientId: person.id,
          name: person.name,
          kind: kind as "text" | "call",
          line: person.notes.trim() || sourceLabel(person.source) || "New",
          reply: `Hi ${firstName(person.name)}, I can help with that. What day works?`,
        };
      }),
  ];

  const history = jobs
    .slice()
    .sort((a, b) => (b.scheduledOn ?? "").localeCompare(a.scheduledOn ?? ""))
    .map((job) => ({
      id: job.id,
      name: job.clientName,
      when: job.scheduledOn ? visitWhen(job) : "No day",
      detail: [room(job), job.town].filter(Boolean).join(" · "),
      state: jobFace(job, today).statusText,
    }));

  const invoices = jobs
    .filter((job) => isFinished(job) || (isBooked(job) && !job.paidOn))
    .map((job) => {
      const paid = Boolean(job.paidOn);
      const when = job.scheduledOn ? spokenDate(job.scheduledOn) : "the visit";
      const amount = formatMoney(paid ? job.totalCents : owedCents(job));
      return {
        id: job.id,
        name: job.clientName,
        amount,
        detail: `${invoiceNumber(job.invoiceNo, business)} · ${paid ? `Paid ${spokenDate(job.paidOn ?? "")}` : `Due ${when}`}`,
        paid,
        text: `Hi ${firstName(job.clientName)}, the visit is ${amount}, due ${when}.`,
      };
    });

  const quoted = jobs
    .filter((job) => isQuote(job))
    .slice()
    .sort((a, b) => b.totalCents - a.totalCents)[0];
  const financing = quoted
    ? (() => {
        const half = Math.floor(quoted.totalCents / 2);
        const rest = quoted.totalCents - half;
        const place = room(quoted).toLowerCase() || "room";
        const plan = `${formatMoney(half)} holds the day. ${formatMoney(rest)} when the ${place} is done.`;
        return {
          id: quoted.id,
          name: quoted.clientName,
          amount: formatMoney(quoted.totalCents),
          plan,
          text: `Hi ${firstName(quoted.clientName)}, ${plan}`,
        };
      })()
    : null;

  const newestQuote = jobs.find((job) => isQuote(job));
  const pictured = newestQuote ?? jobs.find((job) => /photo|video/i.test(job.notes)) ?? null;
  const estimate = pictured
    ? {
        id: pictured.id,
        name: pictured.clientName,
        amount: formatMoney(pictured.totalCents),
        from: /video/i.test(pictured.notes) ? "From the video" : /photo/i.test(pictured.notes) ? "From the photo" : "From the rooms",
        detail: pictured.notes.trim() || [room(pictured), pictured.town].filter(Boolean).join(" · "),
      }
    : null;

  const visit = jobs.find((job) => isVisit(job));

  const posted = clients.find((person) => person.source === "instagram" || person.source === "facebook");
  const social = posted
    ? { name: posted.name, where: sourceLabel(posted.source) || "Social", line: posted.notes.trim() || "A new message." }
    : null;

  // Only a review she logged. Person.notes are private and never stand in for one.
  const loggedReview = feed.find((item) => item.kind === "review");
  const ask = visit ? `Ask ${visit.clientName} after ${spokenDate(visit.scheduledOn ?? "")}.` : "";
  const review = loggedReview ? { name: loggedReview.name, line: loggedReview.line, ask } : null;
  const posts = deskPosts({
    town: visit?.town ?? "",
    room: visit ? room(visit).toLowerCase() : "",
    when: visit?.scheduledOn ? spokenDate(visit.scheduledOn) : "",
    reviewName: review?.name ?? "",
    reviewLine: review?.line ?? "",
    offerAmount: quoted ? formatMoney(workCents(quoted)) : "",
    offerRoom: quoted ? room(quoted).toLowerCase() : "",
    offerTown: quoted?.town ?? "",
    reveal: jobs.some((job) => job.checklist?.some((row) => row.afterId)),
    photos: revealPair(jobs, requests),
  });

  const due = bookTotals(jobs).line;
  const shownId = next?.jobId ?? null;
  const fresh: HomeRecord[] = jobs
    .filter((job) => stateOf(job) === "lead" && job.id !== shownId)
    .map((job) => {
      const request = requests.find((item) => item.jobId === job.id);
      const photos = request?.imageIds.length ?? 0;
      const from = photos > 0 ? `${photos} ${photos === 1 ? "photo" : "photos"}` : "their words";
      return {
        id: job.id,
        name: job.clientName,
        line: `${request?.draft ? capital(request.draft.room) : room(job) || "A room"} from ${from}`,
        money: request?.draft ? `About ${rangePrice(request.draft)}` : "",
        place: "lead" as const,
        openId: request?.id ?? job.id,
      };
    });
  const weekEnd = weekWindow(today).end;
  const visits = jobs
    .filter((job) => isVisit(job) && !job.paidOn)
    .slice()
    .sort((a, b) => `${a.scheduledOn}${a.startsAt ?? ""}`.localeCompare(`${b.scheduledOn}${b.startsAt ?? ""}`));
  const week: HomeRecord[] = visits
    .filter((job) => inThisWeek(job, today))
    .map((job) => {
      const face = jobFace(job, today);
      return {
        id: job.id,
        name: job.clientName,
        line: [visitWhen(job), room(job)].filter(Boolean).join(" · "),
        money: formatMoney(owedCents(job)),
        place: "calendar" as const,
        openId: job.id,
        who: job.helperName,
        status: face.statusText,
        next: face.nextAction,
      };
    });
  const later = visits.filter((job) => (job.scheduledOn ?? "") > weekEnd).length;
  const waitingJobs = jobs.filter((job) => {
    if (job.id === shownId || job.paidOn) return false;
    const state = stateOf(job);
    return state === "estimate_sent" || state === "accepted" || state === "done";
  });
  const stale = staleWaitingCents(jobs, today);
  const staleWaiting = stale > 0 ? `${formatMoney(stale)} waiting over 3 days` : "";
  const waiting: HomeRecord[] = waitingJobs
    .slice()
    .sort((a, b) => {
      const doneA = stateOf(a) === "done" ? 1 : 0;
      const doneB = stateOf(b) === "done" ? 1 : 0;
      if (doneA !== doneB) return doneA - doneB;
      const daysA = daysSinceSent(a.sentAt, today) ?? -1;
      const daysB = daysSinceSent(b.sentAt, today) ?? -1;
      return daysB - daysA;
    })
    .map((job) => {
      const face = jobFace(job, today);
      const ageDays = daysSinceSent(job.sentAt, today) ?? undefined;
      const sentLine =
        ageDays !== undefined && ageDays >= 0 && (stateOf(job) === "estimate_sent" || stateOf(job) === "accepted")
          ? `${ageDays === 0 ? "Sent today" : ageDays === 1 ? "1 day out" : `${ageDays} days out`}`
          : "";
      return stateOf(job) === "done"
        ? {
            id: job.id,
            name: job.clientName,
            line: `Invoice ${invoiceNumber(job.invoiceNo, business)} · done ${job.scheduledOn ? spokenDate(job.scheduledOn) : ""}`.trim(),
            money: formatMoney(owedCents(job)),
            place: "invoice" as const,
            openId: job.id,
            who: job.helperName,
            status: face.statusText,
            next: face.nextAction,
          }
        : {
            id: job.id,
            name: job.clientName,
            line: [sentLine || face.statusText, room(job)].filter(Boolean).join(" · "),
            money: formatMoney(workCents(job)),
            place: "estimate" as const,
            openId: job.id,
            status: face.statusText,
            next: face.nextAction,
            ageDays,
          };
    });
  const named = new Set(jobs.map((job) => job.clientId).filter((id): id is string => Boolean(id)));
  const people: HomeRecord[] = clients
    .filter((person) => !named.has(person.id) && !jobs.some((job) => job.clientName === person.name))
    .map((person) => ({
      id: person.id,
      name: person.name,
      line: person.notes.trim() || "New",
      money: "",
      place: "thread" as const,
      openId: person.id,
    }));
  const book = [
    ...jobs
      .slice()
      .sort((a, b) => recordRank(a, today) - recordRank(b, today) || (a.scheduledOn ?? "9999").localeCompare(b.scheduledOn ?? "9999"))
      .map((job) => {
        const face = jobFace(job, today);
        return {
          id: job.id,
          name: job.clientName,
          line: [face.statusText, job.scheduledOn ? visitWhen(job) : room(job) || job.town].filter(Boolean).join(" · "),
          money: formatMoney(workCents(job)),
          place: recordPlace(job),
          openId: recordPlace(job) === "thread" ? job.clientId || job.id : job.id,
          status: face.statusText,
          next: face.nextAction,
        };
      }),
    ...people,
  ];

  return { next, drafts, due, fresh, week, later, waiting, staleWaiting, book, calendar, inbox, history, invoices, financing, estimate, posts, social, review };
}

function capital(value: string): string {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value;
}

function visitWhen(job: HomeJob): string {
  const day = spokenDate(job.scheduledOn ?? "");
  const span = spokenSpan(job.startsAt, job.endsAt);
  return span ? `${day} · ${span}` : day;
}

function recordRank(job: HomeJob, today: string): number {
  if (isVisit(job) && (job.scheduledOn ?? "") >= today) return 0;
  if (isQuote(job)) return 1;
  if ((isFinished(job) || isBooked(job)) && !job.paidOn) return 2;
  return 3;
}

function recordPlace(job: HomeJob): HomeRecord["place"] {
  if (isQuote(job) && !job.paidOn) return "estimate";
  if (!job.paidOn && job.totalCents > 0 && (isFinished(job) || isBooked(job))) return "invoice";
  if (job.scheduledOn) return "calendar";
  return "thread";
}
