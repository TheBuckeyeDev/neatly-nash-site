"use client";

import type { BookMessage, FeedItem } from "../lib/book";
import { commandCenter, type HomeCommand, type HomeJob, type HomeNext } from "../lib/home";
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
  onOpen: (place: "calendar" | "thread" | "invoice" | "reviews" | "posts", id?: string) => void;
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

      <div className="home-board">
        <button className="home-tile" type="button" onClick={() => onOpen("calendar")}>
          <h3>Calendar</h3>
          <p>{desk.calendar[0] ? `${desk.calendar[0].name.split(" ")[0]} · ${desk.calendar[0].when}` : "Nothing booked"}</p>
        </button>
        <button className="home-tile" type="button" onClick={() => (waiting > 0 ? onCheck() : onOpen("thread", desk.inbox[0]?.clientId))}>
          <h3>Texts</h3>
          <p>{waiting > 0 ? `${waiting} new` : desk.inbox[0]?.line || "No messages"}</p>
        </button>
        <button className="home-tile" type="button" onClick={() => onOpen("invoice", desk.invoices.find((row) => !row.paid)?.id)}>
          <h3>Invoice</h3>
          <p>{desk.invoices[0] ? `${desk.invoices[0].name.split(" ")[0]} · ${desk.invoices[0].amount}` : "None open"}</p>
        </button>
        <button className="home-tile" type="button" onClick={onEstimate}>
          <h3>Estimate</h3>
          <p>{desk.estimate ? `${desk.estimate.name.split(" ")[0]} · ${desk.estimate.amount}` : "Price a room"}</p>
        </button>
        <button className="home-tile" type="button" onClick={() => onOpen("posts")}>
          <h3>Marketing</h3>
          <p>{posted.length > 0 ? `${posted.length} posted` : "3 ready to post"}</p>
        </button>
        <button className="home-tile" type="button" onClick={() => onOpen("reviews")}>
          <h3>Reviews</h3>
          <p>{desk.review ? desk.review.name.split(" ")[0] : "None yet"}</p>
        </button>
      </div>
    </section>
  );
}
