// The home screen is the business, read from the book. The next step is chosen here.

import type { BookMessage, FeedItem } from "./book";
import { sourceLabel, type Person } from "./clients";
import { googleCalendarUrl, spokenDate } from "./connections";
import { spokenSpan } from "./when";
import { planDay, type DayAction, type DayCard } from "./day";
import { jobFace, personFace, scheduledThisWeek, type JobTransition } from "./jobstate";
import { invoiceNumber } from "./invoice";
import { deskPosts, revealPair, type DeskPost } from "./posts";
import { formatMoney, SPACES } from "./pricing";
import { latestThreads } from "./thread";
import { RANGE_LABEL, isOpen, rangePrice, type Request } from "./capture";
import { bookTotals, owedCents, workCents } from "./money";
import { daysOut } from "./estimate";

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
  startsAt?: string | null;
  endsAt?: string | null;
  notes: string;
  spoken: string[];
  onCalendar?: boolean;
  paidOn?: string | null;
  visit?: { spaceIds: string[] };
  depositOn?: string | null;
  transitions?: JobTransition[] | null;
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
  statusText: string;
  nextAction: string;
  action: DayAction;
  jobId: string | null;
  clientId: string | null;
  href: string | null;
  photoId?: string;
};

export type HomeRecord = {
  id: string;
  name: string;
  line: string;
  money: string;
  place: "calendar" | "thread" | "invoice" | "estimate" | "lead";
  openId: string;
  statusText: string;
  nextAction: string;
  /** The helper going, when it isn't her. */
  who?: string;
  photoId?: string;
  /** True when this row is an estimate she can nudge. */
  nudge?: boolean;
};

export type HomeDraft = {
  id: string;
  clientId: string | null;
  name: string;
  line: string;
  range: string;
  label: string;
  photoId?: string;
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
  /** Dollars on estimates that have been out more than 3 days. */
  waitingOld: string;
  /** The action queue, other than the featured next visit. */
  todo: HomeRecord[];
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

function stage(job: HomeJob): string {
  return jobFace(job).statusText;
}

function whyFor(action: DayAction, name: string, when: string): string {
  if (action === "calendar") return `${name} is booked for ${when}. The visit is not on the calendar yet.`;
  if (action === "call") return `${name} has not been called.`;
  if (action === "book") return `${name} has a price and no day.`;
  if (action === "pay") return `${name} is finished and the invoice is still open.`;
  if (action === "done") return `${name}'s visit is today.`;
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
  const waitsOnDeposit = plan.next?.action === "book" && plan.next.label === "Deposit in";
  const nudging = plan.next?.action === "text" && plan.next.label === "Send a nudge";
  const next: HomeNext | null = plan.next
    ? {
        line: plan.next.label,
        why: (nextJob?.helperName ? `${nextJob.helperName} has this visit. ` : "") + (plan.next.state === "scheduled"
          ? `${plan.next.clientName} is booked for ${plan.next.when}.`
          : waitsOnDeposit
          ? `${plan.next.clientName} has a price. The day waits on the deposit.`
          : nudging
            ? `${plan.next.clientName} hasn't answered the estimate in two days.`
            : whyFor(plan.next.action ?? "book", plan.next.clientName, plan.next.when)),
        label: plan.next.label || "Do this",
        statusText: plan.next.statusText,
        nextAction: plan.next.label,
        action: plan.next.action ?? "book",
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
        photoId: request.imageIds[0] ?? "",
      };
    });
  const shown = next?.clientId ? requests.find((request) => isOpen(request) && request.draft && request.clientId === next.clientId) : undefined;
  const sender = clients.find((person) => person.id === shown?.clientId);
  if (next && shown?.draft && sender) {
    next.why = `From ${firstName(sender.name)}'s photos, the ${shown.draft.room} is about ${rangePrice(shown.draft)}. Confirm at the walkthrough.`;
  }

  const calendar = jobs
    .filter((job) => job.scheduledOn && job.scheduledOn >= today && (job.status === "booked" || job.status === "in_progress"))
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
      state: stage(job),
    }));

  const invoices = jobs
    .filter((job) => job.status === "done" || ((job.status === "booked" || job.status === "in_progress") && !job.paidOn))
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
    .filter((job) => job.status === "quoted" || job.status === "walkthrough")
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

  const newestQuote = jobs.find((job) => job.status === "quoted" || job.status === "walkthrough");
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

  const visit = jobs.find((job) => (job.status === "booked" || job.status === "in_progress") && job.scheduledOn);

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
    offerName: financing?.name ?? "",
    offerAmount: financing?.amount ?? "",
    offerRoom: quoted ? room(quoted).toLowerCase() : "",
    reveal: jobs.some((job) => job.checklist?.some((row) => row.afterId)),
    photos: revealPair(jobs, requests),
  });

  const due = bookTotals(jobs).line;
  const shownId = next?.jobId ?? null;
  const fresh: HomeRecord[] = jobs
    .filter((job) => job.status === "lead" && job.id !== shownId)
    .map((job) => {
      const request = requests.find((item) => item.jobId === job.id);
      const photos = request?.imageIds.length ?? 0;
      const from = photos > 0 ? `${photos} ${photos === 1 ? "photo" : "photos"}` : "their words";
      const face = jobFace(job);
      return {
        id: job.id,
        name: job.clientName,
        line: `${request?.draft ? capital(request.draft.room) : room(job) || "A room"} from ${from}`,
        money: request?.draft ? `About ${rangePrice(request.draft)}` : "",
        place: "lead" as const,
        openId: request?.id ?? job.id,
        statusText: face.statusText,
        nextAction: face.nextAction,
      };
    });
  const visits = jobs
    .filter((job) => scheduledThisWeek(job, today) || (job.scheduledOn && job.scheduledOn > today && (job.status === "booked" || job.status === "in_progress") && !job.paidOn))
    .slice()
    .sort((a, b) => `${a.scheduledOn}${a.startsAt ?? ""}`.localeCompare(`${b.scheduledOn}${b.startsAt ?? ""}`));
  const week: HomeRecord[] = visits
    .filter((job) => scheduledThisWeek(job, today))
    .map((job) => {
      const face = jobFace(job);
      return {
        id: job.id,
        name: job.clientName,
        line: [visitWhen(job), room(job)].filter(Boolean).join(" · "),
        money: formatMoney(owedCents(job)),
        place: "calendar" as const,
        openId: job.id,
        who: job.helperName,
        statusText: face.statusText,
        nextAction: face.nextAction,
      };
    });
  const later = visits.filter((job) => job.scheduledOn && !scheduledThisWeek(job, today)).length;
  const waiting: HomeRecord[] = jobs
    .filter((job) => {
      if (job.id === shownId || job.paidOn) return false;
      const state = jobFace(job).state;
      return state === "estimate_sent" || state === "estimate_drafted" || state === "done" || state === "accepted";
    })
    .slice()
    .sort((a, b) => {
      const aSent = jobFace(a).state === "estimate_sent";
      const bSent = jobFace(b).state === "estimate_sent";
      if (aSent && bSent) return (daysOut(b, today) ?? 0) - (daysOut(a, today) ?? 0) || a.clientName.localeCompare(b.clientName);
      if (aSent) return -1;
      if (bSent) return 1;
      return (a.status === "done" ? 0 : 1) - (b.status === "done" ? 0 : 1);
    })
    .map((job) => {
      const face = jobFace(job);
      const days = face.state === "estimate_sent" ? daysOut(job, today) : null;
      const age = days === null ? "" : days === 1 ? "1 day" : `${days} days`;
      return job.status === "done"
        ? {
            id: job.id,
            name: job.clientName,
            line: `Invoice ${invoiceNumber(job.invoiceNo, business)} · done ${job.scheduledOn ? spokenDate(job.scheduledOn) : ""}`.trim(),
            money: formatMoney(owedCents(job)),
            place: "invoice" as const,
            openId: job.id,
            who: job.helperName,
            statusText: face.statusText,
            nextAction: face.nextAction,
          }
        : {
            id: job.id,
            name: job.clientName,
            line: [age, room(job)].filter(Boolean).join(" · "),
            money: formatMoney(workCents(job)),
            place: "estimate" as const,
            openId: job.id,
            statusText: face.statusText,
            nextAction: face.nextAction,
            nudge: face.state === "estimate_sent",
          };
    });
  const waitingOldCents = jobs
    .filter((job) => jobFace(job).state === "estimate_sent" && (daysOut(job, today) ?? 0) > 3)
    .reduce((sum, job) => sum + workCents(job), 0);
  const waitingOld = waitingOldCents > 0 ? `${formatMoney(waitingOldCents)} waiting over 3 days` : "";
  const named = new Set(jobs.map((job) => job.clientId).filter((id): id is string => Boolean(id)));
  const people: HomeRecord[] = clients
    .filter((person) => !named.has(person.id) && !jobs.some((job) => job.clientName === person.name))
    .map((person) => {
      const face = personFace(person);
      return {
        id: person.id,
        name: person.name,
        line: person.notes.trim() || "New",
        money: "",
        place: "thread" as const,
        openId: person.id,
        statusText: face.statusText,
        nextAction: face.nextAction,
      };
    });
  const book = [
    ...jobs
      .slice()
      .sort((a, b) => recordRank(a, today) - recordRank(b, today) || (a.scheduledOn ?? "9999").localeCompare(b.scheduledOn ?? "9999"))
      .map((job) => {
        const face = jobFace(job);
        return {
          id: job.id,
          name: job.clientName,
          line: [job.scheduledOn ? visitWhen(job) : room(job) || job.town].filter(Boolean).join(" · "),
          money: formatMoney(workCents(job)),
          place: recordPlace(job),
          openId: recordPlace(job) === "thread" ? job.clientId || job.id : job.id,
          statusText: face.statusText,
          nextAction: face.nextAction,
        };
      }),
    ...people,
  ];

  const todo: HomeRecord[] = plan.waiting.map((card) => ({
    id: card.id,
    name: card.clientName,
    line: card.detail,
    money: "",
    place: todoPlace(card),
    openId: card.id,
    statusText: card.statusText,
    nextAction: card.label,
  }));

  const photoFor = (name: string) => {
    const person = clients.find((item) => item.name === name);
    return person?.photoIds?.[0] ?? requests.find((item) => item.clientId === person?.id && item.imageIds[0])?.imageIds[0] ?? "";
  };
  const withPhoto = (rows: HomeRecord[]) => rows.map((row) => ({ ...row, photoId: photoFor(row.name) }));
  if (next) next.photoId = photoFor(plan.next?.clientName ?? "");

  return {
    next,
    drafts,
    due,
    fresh: withPhoto(fresh),
    week: withPhoto(week),
    later,
    waiting: withPhoto(waiting),
    book: withPhoto(book),
    calendar,
    inbox,
    history,
    invoices,
    financing,
    estimate,
    posts,
    social,
    review,
    todo: withPhoto(todo),
    waitingOld,
  };
}

function todoPlace(card: DayCard): HomeRecord["place"] {
  if (card.action === "pay") return "invoice";
  if (card.action === "calendar" || card.state === "scheduled" || card.state === "in_progress") return "calendar";
  if (card.state === "lead") return "thread";
  return "estimate";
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
  if ((job.status === "booked" || job.status === "in_progress") && job.scheduledOn && job.scheduledOn >= today) return 0;
  if (job.status === "quoted" || job.status === "walkthrough") return 1;
  if ((job.status === "done" || job.status === "booked" || job.status === "in_progress") && !job.paidOn) return 2;
  return 3;
}

function recordPlace(job: HomeJob): HomeRecord["place"] {
  if ((job.status === "quoted" || job.status === "walkthrough") && !job.paidOn) return "estimate";
  if (!job.paidOn && job.totalCents > 0 && (job.status === "done" || job.status === "booked" || job.status === "in_progress")) return "invoice";
  if (job.scheduledOn) return "calendar";
  return "thread";
}
