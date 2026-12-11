"use client";

import { useState } from "react";
import type { BookMessage, FeedItem } from "../lib/book";
import { commandCenter, type HomeCommand, type HomeJob, type HomeNext, type HomeRecord } from "../lib/home";
import type { Person } from "../lib/clients";
import type { Request } from "../lib/capture";
import { EMPTY } from "../lib/empty";
import { openPhotos } from "../lib/photo";
import { DraftCard } from "./capture";

export function HomeScreen({
  jobs,
  clients,
  today,
  onNext,
  onOpen,
  onCheck,
  feed = [],
  messages = [],
  waiting = 0,
  who = "",
  business = "",
  report,
  onSwitch,
  requests = [],
  onCapture,
  onQuote,
  onNew,
  onDraft,
  onNudge,
  answer = null,
  onUndo,
}: {
  jobs: HomeJob[];
  clients: Person[];
  today: string;
  onNext: (step: HomeNext) => void;
  onOpen: (place: HomeRecord["place"] | "reviews" | "posts" | "team" | "ledger", id?: string) => void;
  onCheck: () => void;
  feed?: FeedItem[];
  messages?: BookMessage[];
  waiting?: number;
  who?: string;
  business?: string;
  report?: { open: string; lines: string[] };
  onSwitch?: () => void;
  requests?: Request[];
  onCapture?: () => void;
  onQuote?: () => void;
  onNew?: (note: string) => void;
  onDraft?: (requestId: string, step: "start" | "text" | "drop" | { tie: string }) => void;
  onNudge?: (jobId: string) => void;
  answer?: Reply | null;
  onUndo?: () => void;
}) {
  const desk: HomeCommand = commandCenter(jobs, clients, today, feed, messages, requests, business);
  const empty = jobs.length === 0 && clients.length === 0 && requests.length === 0;
  return (
    <section className="home banded">
      <div className="back-row">
        <h2>Home</h2>
        {who ? (
          <button className="text-btn" type="button" onClick={onSwitch} aria-label={`Signed in as ${who}. Switch`}>
            Switch
          </button>
        ) : null}
      </div>

      {onCapture || desk.drafts.length > 0 || desk.fresh.length > 0 ? (
        <div className="band">
          {onCapture ? (
            <button className="photo-start" type="button" onClick={onCapture}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="3" y="6.5" width="18" height="13" rx="3" />
                <path d="M8.5 6.5 10 4h4l1.5 2.5" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <span>
                <strong>New from photos</strong>
                <em>Save what a client sent. It becomes a lead with a price range.</em>
              </span>
            </button>
          ) : null}

          {desk.drafts.map((draft) => (
            <DraftCard
              key={draft.id}
              name={draft.name}
              line={draft.line}
              range={draft.range}
              photoUrl={draft.photoId ? openPhotos().get(draft.photoId) ?? "" : ""}
              people={draft.clientId ? null : clients}
              onStart={() => onDraft?.(draft.id, "start")}
              onText={() => onDraft?.(draft.id, "text")}
              onTie={(clientId) => onDraft?.(draft.id, { tie: clientId })}
              onDrop={() => onDraft?.(draft.id, "drop")}
            />
          ))}
          {desk.fresh.length > 0 ? <Rows title="Leads from photos" rows={desk.fresh} onOpen={onOpen} /> : null}
        </div>
      ) : null}

      {empty ? null : (
        <div className="band">
          <div className="book-total" aria-label="Open dollars">
            <p>{report?.open ?? desk.due}</p>
            {report?.lines.length ? <p className="note-line">{report.lines.join(" · ")}</p> : null}
          </div>
        </div>
      )}

      <div className="band">
        {answer ? <Answer answer={answer} onUndo={onUndo} /> : null}
        {desk.next ? (
          <article className="home-next">
            <p className="step-label">Next · {desk.next.statusText}</p>
            {desk.next.photoId && openPhotos().get(desk.next.photoId) ? (
              <img className="row-thumb" src={openPhotos().get(desk.next.photoId) ?? ""} alt="" />
            ) : null}
            <p className="say">{desk.next.nextAction}</p>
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
        ) : empty ? (
          <article className="home-next">
            <p className="say">{EMPTY.home}</p>
          </article>
        ) : (
          <article className="home-next">
            <p className="say">{EMPTY.homeQuiet}</p>
          </article>
        )}
      </div>

      {empty ? (
        waiting > 0 ? (
          <div className="band">
            <button className="text-btn" type="button" onClick={onCheck}>
              {waiting === 1 ? "1 new text" : `${waiting} new texts`}
            </button>
          </div>
        ) : null
      ) : (
        <>
          <div className="band">
            <Rows title="To do" rows={desk.todo} onOpen={onOpen} empty="Nothing else to do." />
            <NewPerson onNew={onNew} />
            {onQuote ? (
              <button className="primary wide" type="button" onClick={onQuote}>
                Price a room
              </button>
            ) : null}
          </div>
          <div className="band">
            <Rows
              title="This week"
              rows={desk.week}
              onOpen={onOpen}
              empty={EMPTY.week}
            />
            {desk.later > 0 ? (
              <button className="text-btn" type="button" onClick={() => onOpen("calendar")}>
                {desk.later} more booked after this week
              </button>
            ) : null}
          </div>
          <div className="band">
            <h3>Waiting on them</h3>
            {desk.waitingOld ? <p className="say">{desk.waitingOld}</p> : null}
            {desk.waiting.length === 0 ? (
              <p className="note-line">{EMPTY.waiting}</p>
            ) : (
              <div className="book">
                {desk.waiting.map((row) => (
                  <div className="wait-row" key={row.id}>
                    <button className="book-row" type="button" onClick={() => onOpen(row.place, row.openId)}>
                      {row.photoId && openPhotos().get(row.photoId) ? (
                        <img className="row-thumb" src={openPhotos().get(row.photoId) ?? ""} alt="" />
                      ) : null}
                      <span>
                        <strong>{row.name}</strong>
                        <em>{[row.statusText, row.nextAction, row.line].filter(Boolean).join(" · ")}</em>
                      </span>
                      {row.money ? <b>{row.money}</b> : null}
                    </button>
                    {row.nudge && onNudge ? (
                      <button className="secondary" type="button" onClick={() => onNudge(row.id)}>
                        Nudge
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
            {waiting > 0 ? (
              <button className="text-btn" type="button" onClick={onCheck}>
                {waiting === 1 ? "1 new text" : `${waiting} new texts`}
              </button>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}

function Rows({
  title,
  rows,
  onOpen,
  empty = "",
}: {
  title: string;
  rows: HomeRecord[];
  onOpen: (place: HomeRecord["place"], id?: string) => void;
  empty?: string;
}) {
  return (
    <div className="home-block">
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p className="note-line">{empty}</p>
      ) : (
        <div className="book">
          {rows.map((row) => (
            <button className="book-row" type="button" key={row.id} onClick={() => onOpen(row.place, row.openId)}>
              {row.photoId && openPhotos().get(row.photoId) ? (
                <img className="row-thumb" src={openPhotos().get(row.photoId) ?? ""} alt="" />
              ) : null}
              <span>
                <strong>
                  {row.name}
                  {row.who ? <i className="who-tag">{row.who}</i> : null}
                </strong>
                <em>{[row.statusText, row.nextAction, row.line].filter(Boolean).join(" · ")}</em>
              </span>
              {row.money ? <b>{row.money}</b> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NewPerson({ onNew }: { onNew?: (note: string) => void }) {
  const [writing, setWriting] = useState(false);
  const [line, setLine] = useState("");
  if (!onNew) return null;
  if (!writing) {
    return (
      <button className="text-btn" type="button" onClick={() => setWriting(true)}>
        Someone new
      </button>
    );
  }
  return (
    <form
      className="intake"
      onSubmit={(event) => {
        event.preventDefault();
        onNew(line);
        setLine("");
      }}
    >
      <input value={line} onChange={(event) => setLine(event.target.value)} aria-label="Someone new" />
      <button className="primary" type="submit">
        Read it
      </button>
    </form>
  );
}

export type Reply = { text: string; undo?: () => void; key: number };

/** The answer to a tap, shown where she tapped, with Undo when the tap changed the book. */
export function Answer({ answer, onUndo }: { answer: Reply; onUndo?: () => void }) {
  return (
    <p className="answer-line" role="status" key={answer.key}>
      <span>{answer.text}</span>
      {answer.undo && onUndo ? (
        <button className="text-btn" type="button" onClick={onUndo}>
          Undo
        </button>
      ) : null}
    </p>
  );
}
