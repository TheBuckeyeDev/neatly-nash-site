"use client";

import type { BookMessage, FeedItem } from "../lib/book";
import { commandCenter, type HomeCommand, type HomeJob, type HomeNext, type HomeRecord } from "../lib/home";
import type { Person } from "../lib/clients";
import type { Request } from "../lib/capture";
import { DraftCard } from "./capture";

export function HomeScreen({
  jobs,
  clients,
  today,
  onNext,
  onEstimate,
  onOpen,
  onCheck,
  feed = [],
  messages = [],
  waiting = 0,
  posted = [],
  who = "",
  report,
  onSwitch,
  onName,
  requests = [],
  onCapture,
  onDraft,
}: {
  jobs: HomeJob[];
  clients: Person[];
  today: string;
  onNext: (step: HomeNext) => void;
  onText: (clientId: string, body: string) => void;
  onCall: (clientId: string) => void;
  onPaid: (jobId: string) => void;
  onEstimate: () => void;
  onCopy: (line: string) => void;
  onOpen: (place: HomeRecord["place"] | "reviews" | "posts" | "team" | "ledger", id?: string) => void;
  onCheck: () => void;
  feed?: FeedItem[];
  messages?: BookMessage[];
  waiting?: number;
  posted?: string[];
  who?: string;
  report?: { open: string; lines: string[] };
  onSwitch?: () => void;
  /** Set while her business has no name. Clients would otherwise see a quote with no name on it. */
  onName?: () => void;
  requests?: Request[];
  onCapture?: () => void;
  onDraft?: (requestId: string, step: "start" | "text" | "drop" | { tie: string }) => void;
}) {
  const desk: HomeCommand = commandCenter(jobs, clients, today, feed, messages, requests);
  return (
    <section className="home">
      <div className="back-row">
        <h2>Home</h2>
        {who ? (
          <button className="text-btn" type="button" onClick={onSwitch} aria-label={`Signed in as ${who}. Switch`}>
            Switch
          </button>
        ) : null}
      </div>
      {onName ? (
        <button className="text-btn home-nudge" type="button" onClick={onName}>
          Add your business name. Clients see it on quotes.
        </button>
      ) : null}
      {report ? (
        <div className="report" aria-label="Open dollars">
          <p className="book-due">Open {report.open}</p>
          <p className="note-line">{report.lines.join(" · ")}</p>
        </div>
      ) : null}
      {desk.next ? (
        <article className="home-next">
          <p className="step-label">Next</p>
          <p className="say">{desk.next.line}</p>
          <p className="note-line">{desk.next.why}</p>
          {desk.next.href ? (
            <a
              className="primary"
              href={desk.next.href}
              onClick={(event) => {
                event.preventDefault();
                onNext(desk.next as HomeNext);
              }}
            >
              {desk.next.label}
            </a>
          ) : (
            <button className="primary" type="button" onClick={() => desk.next && onNext(desk.next)}>
              {desk.next.label}
            </button>
          )}
        </article>
      ) : jobs.length === 0 && clients.length === 0 ? (
        <article className="home-next">
          <p className="say">Your book is open.</p>
          <p className="note-line">Start with photos a client sent, or price a room from Today. Everything stays on this phone.</p>
        </article>
      ) : (
        <article className="home-next">
          <p className="say">Nothing is waiting.</p>
        </article>
      )}

      {desk.drafts.map((draft) => (
        <DraftCard
          key={draft.id}
          name={draft.name}
          line={draft.line}
          range={draft.range}
          people={draft.clientId ? null : clients}
          onStart={() => onDraft?.(draft.id, "start")}
          onText={() => onDraft?.(draft.id, "text")}
          onTie={(clientId) => onDraft?.(draft.id, { tie: clientId })}
          onDrop={() => onDraft?.(draft.id, "drop")}
        />
      ))}

      <p className="book-due">Due {desk.due}</p>
      <div className="book">
        {desk.book.map((row) => (
          <button className="book-row" type="button" key={row.id} onClick={() => onOpen(row.place, row.openId)}>
            <span>
              <strong>{row.name}</strong>
              <em>{row.line}</em>
            </span>
            {row.money ? <b>{row.money}</b> : null}
          </button>
        ))}
      </div>
      <div className="door-row">
        {onCapture ? (
          <button type="button" onClick={onCapture}>
            Capture
          </button>
        ) : null}
        <button type="button" onClick={() => (waiting > 0 ? onCheck() : onOpen("thread", desk.inbox[0]?.clientId))}>
          {waiting > 0 ? `Texts ${waiting}` : "Texts"}
        </button>
        <button type="button" onClick={() => onOpen("invoice", desk.invoices.find((row) => !row.paid)?.id)}>
          Invoice
        </button>
        <button type="button" onClick={onEstimate}>
          Estimate
        </button>
        <button type="button" onClick={() => onOpen("posts")}>{posted.length > 0 ? "Posted" : "Marketing"}</button>
        <button type="button" onClick={() => onOpen("reviews")}>Reviews</button>
        <button type="button" onClick={() => onOpen("calendar")}>Calendar</button>
        <button type="button" onClick={() => onOpen("team")}>Team</button>
        <button type="button" onClick={() => onOpen("ledger")}>Books</button>
      </div>
    </section>
  );
}
