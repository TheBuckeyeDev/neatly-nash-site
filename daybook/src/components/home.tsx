"use client";

import type { BookMessage, FeedItem } from "../lib/book";
import { commandCenter, type HomeCommand, type HomeJob, type HomeNext, type HomeRecord } from "../lib/home";
import type { Person } from "../lib/clients";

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
}) {
  const desk: HomeCommand = commandCenter(jobs, clients, today, feed, messages);
  return (
    <section className="home">
      <h2>Home</h2>
      {desk.next ? (
        <article className="home-next">
          <p className="step-label">Daybook picked this</p>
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
      ) : (
        <article className="home-next">
          <p className="say">Nothing is waiting.</p>
        </article>
      )}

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
