"use client";

import { isFinished, isVisit, stateOf } from "../lib/jobstate";
import type { Totals } from "../lib/money";
import { useState } from "react";
import { invoiceDocument, type InvoiceJob } from "../lib/invoice";
import { monthOf } from "../lib/month";
import type { DeskPost } from "../lib/posts";
import { threadFor, type ThreadMessage } from "../lib/thread";
import { callUrl, spokenDate } from "../lib/connections";
import { recordCardPayment } from "../lib/card";
import { helloText, textOnPhone } from "../lib/handoff";
import { spokenSpan } from "../lib/when";
import { EMPTY } from "../lib/empty";
import { PRODUCT_NAME } from "../lib/product";
import { PayButton, type PayAsk } from "./pay";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function MonthScreen({
  today,
  jobs,
  onHome,
  onBack,
  onBook,
  totals,
}: {
  today: string;
  jobs: { id: string; clientName: string; scheduledOn: string | null; startsAt?: string | null; endsAt?: string | null; status: string; town: string; serviceName: string; totalCents?: number; laborCents?: number; materialsCents?: number; travelCents?: number; paidOn?: string | null; depositOn?: string | null }[];
  totals: Totals;
  onHome: () => void;
  onBack: () => void;
  onBook: (jobId: string, date: string, startsAt: string, endsAt: string) => void;
}) {
  const [startsAt, setStartsAt] = useState("09:00");
  const [endsAt, setEndsAt] = useState("17:00");
  const marks = jobs
    .filter((job) => job.scheduledOn && (isVisit(job) || isFinished(job)))
    .map((job) => ({ date: job.scheduledOn ?? "", name: job.clientName }));
  const month = monthOf(today, marks);
  const nextVisit = jobs.find((job) => isVisit(job) && (job.scheduledOn ?? "") >= today);
  const [selected, setSelected] = useState(nextVisit?.scheduledOn || today);
  const visiting = jobs.filter((job) => job.scheduledOn === selected && (isVisit(job) || isFinished(job)));
  const waiting = jobs.filter((job) => (stateOf(job) === "deposit_paid" || stateOf(job) === "accepted") && !job.scheduledOn);
  const picture = totals;
  return (
    <section className="today">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>{month.title}</h2>
      <p className="say">{picture.line}</p>
      <p className="note-line">{picture.bookedLabel}</p>
      <p className="note-line">{picture.waitingLabel}</p>
      <div className="month-grid" role="grid" aria-label={month.title}>
        {WEEKDAYS.map((label, index) => (
          <span className="month-dow" key={`${label}-${index}`}>
            {label}
          </span>
        ))}
        {month.weeks.flat().map((cell) => (
          <button
            key={cell.date}
            type="button"
            aria-pressed={cell.date === selected}
            aria-label={`${cell.date}${cell.names.length ? `, ${cell.names.join(", ")}` : ""}`}
            className={cell.inMonth ? "" : "muted"}
            onClick={() => setSelected(cell.date)}
          >
            <span>{cell.day}</span>
            {cell.names[0] ? <span className="day-name">{cell.names[0]}</span> : null}
          </button>
        ))}
      </div>
      <h3>{spokenDate(selected)}</h3>
      {visiting.length === 0 ? <p className="empty">{EMPTY.day}</p> : null}
      {visiting.map((job) => (
        <article className="home-row" key={job.id}>
          <div>
            <h4>{job.clientName}</h4>
            <p>{[job.serviceName, job.town, spokenSpan(job.startsAt, job.endsAt)].filter(Boolean).join(" · ")}</p>
          </div>
        </article>
      ))}
      {waiting.length > 0 ? (
        <div className="card-form">
          <p className="step-label">Book onto this day</p>
          <label>
            Starts
            <input type="time" aria-label="Starts" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
          </label>
          <label>
            Ends
            <input type="time" aria-label="Ends" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
          </label>
        </div>
      ) : null}
      {waiting.map((job) => (
        <button className="secondary" type="button" key={job.id} onClick={() => onBook(job.id, selected, startsAt, endsAt)}>
          Book {job.clientName}
        </button>
      ))}
    </section>
  );
}

export function ThreadScreen({
  people,
  messages,
  openId,
  draft,
  onOpen,
  onDraft,
  onSend,
  onCall,
  onLeave,
  businessName = "",
  calling = false,
  callNote = "",
  onCallNote,
  onEnd,
  onHome,
  onBack,
  onPhotos,
  sentTo = null,
  complianceLine = "",
}: {
  people: { id: string; name: string; phone: string }[];
  messages: ThreadMessage[];
  openId: string | null;
  draft: string;
  onOpen: (clientId: string) => void;
  onDraft: (value: string) => void;
  onSend: (clientId: string, body: string) => void;
  onCall: (clientId: string) => void;
  onLeave?: (clientId: string, kind: "text" | "call", body: string) => void;
  businessName?: string;
  calling?: boolean;
  callNote?: string;
  onCallNote?: (value: string) => void;
  onEnd?: (clientId: string, note: string) => void;
  onHome: () => void;
  onBack: () => void;
  onPhotos?: (clientId: string) => void;
  /** The client whose text just went out, for the Sent line. */
  sentTo?: string | null;
  complianceLine?: string;
}) {
  const person = people.find((item) => item.id === openId) ?? null;
  const thread = person ? threadFor(messages, person.id) : [];
  if (!person) {
    const rows = people.filter((item) => messages.some((message) => message.clientId === item.id) || item.phone.trim() !== "");
    return (
      <section className="today">
        <div className="back-row">
          <button className="text-btn" type="button" onClick={onBack}>
            Back
          </button>
          <button className="text-btn" type="button" onClick={onHome}>
            Home
          </button>
        </div>
        <h2>Texts and calls</h2>
        {rows.map((item) => {
          const latest = threadFor(messages, item.id).at(-1);
          return (
            <button className="job-open client-row" type="button" key={item.id} onClick={() => onOpen(item.id)}>
              <span>
                <h3>{item.name}</h3>
                <p>{latest?.body || "No message yet."}</p>
              </span>
            </button>
          );
        })}
      </section>
    );
  }
  return (
    <section className="today">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={() => onOpen("")}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>{person.name}</h2>
      <div className="thread">
        {thread.length === 0 ? <p className="empty">{EMPTY.thread}</p> : null}
        {thread.map((message) => (
          <p className={message.who === "her" ? "bubble her" : "bubble them"} key={message.id}>
            {message.kind === "call" ? "Call. " : ""}
            {message.body}
          </p>
        ))}
      </div>
      <form
        className="intake"
        onSubmit={(event) => {
          event.preventDefault();
          const words = draft.trim().split(/\s+/).filter(Boolean);
          if (words.length < 3) return;
          const body = draft.trim();
          onSend(person.id, body);
          const phoneDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
          if (!phoneDevice) return;
          const link = textOnPhone(person.phone, body);
          if (link) window.location.href = link;
        }}
      >
        <textarea
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder="Write a text"
          aria-label="Write a text"
          rows={draft.length > 60 ? 4 : 2}
        />
        <button className="primary" type="submit" disabled={draft.trim().split(/\s+/).filter(Boolean).length < 3}>
          Send
        </button>
      </form>
      {/Android|iPhone|iPad|iPod/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent) ? null : (
        <div className="row-actions">
          <button
            className="secondary"
            type="button"
            onClick={() => {
              if (draft.trim() === "") return;
              void navigator.clipboard?.writeText(draft.trim());
            }}
          >
            Copy message
          </button>
          {person.phone.trim() ? <p className="note-line">{person.phone}</p> : null}
        </div>
      )}
      <p className="send-state" role="status">
        {draft.trim() ? (
          <span className="ready">Ready to send. Read it over, then tap Send.</span>
        ) : sentTo === person.id ? (
          <span className="sent">Sent to {person.name.split(" ")[0]}.</span>
        ) : null}
      </p>
      {complianceLine ? <p className="note-line">{complianceLine}</p> : null}
      {calling ? (
        <form
          className="call-panel"
          onSubmit={(event) => {
            event.preventDefault();
            onEnd?.(person.id, callNote);
          }}
        >
          <p className="say">On a call with {person.name.split(" ")[0]}.</p>
          <input aria-label="What they said" value={callNote} onChange={(event) => onCallNote?.(event.target.value)} placeholder="What they said" />
          <button className="primary" type="submit">
            End the call
          </button>
        </form>
      ) : person.phone.trim() ? (
        <button className="text-btn" type="button" onClick={() => onCall(person.id)}>
          Call {person.name.split(" ")[0]}
        </button>
      ) : null}
      {onPhotos ? (
        <button className="text-btn" type="button" onClick={() => onPhotos(person.id)}>
          Add their photos
        </button>
      ) : null}
      {callUrl(person.phone) ? (
        <div className="row-actions">
          <a className="secondary" href={callUrl(person.phone) ?? undefined} onClick={() => onLeave?.(person.id, "call", `Called ${person.name} on the phone.`)}>
            Call on the phone
          </a>
          {draft.trim() ? null : (
            <button className="secondary" type="button" onClick={() => onDraft(helloText(person.name, businessName))}>
              Start a hello
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}

export function InvoiceScreen({
  jobs,
  selectedId,
  businessName,
  onOpen,
  onSend,
  onPaid,
  onCard,
  payLink,
  onName,
  onConnections,
  onHome,
  onBack,
}: {
  jobs: InvoiceJob[];
  selectedId: string | null;
  businessName: string;
  onOpen: (jobId: string) => void;
  onSend: (jobId: string, text: string) => void;
  onPaid: (jobId: string) => void;
  onCard: (jobId: string, last4: string) => void;
  payLink: (jobId: string) => PayAsk;
  onName: () => void;
  onConnections: () => void;
  onHome: () => void;
  onBack: () => void;
}) {
  const [recording, setRecording] = useState(false);
  const [last4, setLast4] = useState("");
  const [cardError, setCardError] = useState("");
  const job = jobs.find((item) => item.id === selectedId) ?? null;
  if (!job) {
    return (
      <section className="today">
        <div className="back-row">
          <button className="text-btn" type="button" onClick={onBack}>
            Back
          </button>
          <button className="text-btn" type="button" onClick={onHome}>
            Home
          </button>
        </div>
        <h2>Invoices</h2>
        {jobs.length === 0 ? <p className="empty">{EMPTY.invoice}</p> : null}
        {jobs.map((item) => {
          const doc = invoiceDocument(item, businessName);
          return (
            <button className="job-open client-row" type="button" key={item.id} onClick={() => onOpen(item.id)}>
              <span>
                <h3>{item.clientName}</h3>
                <p>
                  {doc.number} · {doc.paid ? `Paid ${doc.paidOn}` : `Due ${doc.due}`}
                </p>
              </span>
              <strong>{doc.total}</strong>
            </button>
          );
        })}
      </section>
    );
  }
  const doc = invoiceDocument(job, businessName);
  const pay = payLink(job.id);
  return (
    <section className="today">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={() => onOpen("")}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <article className="invoice-sheet">
        {doc.business ? (
          <p className="step-label">{doc.business}</p>
        ) : (
          <button className="text-btn" type="button" onClick={onName}>
            Add your business name so it's on the invoice
          </button>
        )}
        <h2>Invoice {doc.number}</h2>
        <p>
          {doc.billTo}
          {doc.town ? ` · ${doc.town}` : ""}
        </p>
        <p>{doc.room}</p>
        <ul className="invoice-lines">
          {doc.lines.map((line) => (
            <li key={line.label}>
              <span>{line.label}</span>
              <span>{line.amount}</span>
            </li>
          ))}
        </ul>
        <p className="price">{doc.total}</p>
        <p>{doc.paid ? `Paid ${doc.paidOn}` : `Due ${doc.due}`}</p>
      </article>
      {doc.paid ? null : (
        <div className="row-actions">
          <button className="secondary" type="button" onClick={() => onSend(job.id, doc.text)}>
            Send the invoice
          </button>
          <PayButton ask={pay} className="primary">
            Ask them to pay {doc.total}
          </PayButton>
          <button className="text-btn" type="button" onClick={() => setRecording((open) => !open)}>
            Record a card payment
          </button>
          <button className="text-btn" type="button" onClick={() => onPaid(job.id)}>
            Mark paid
          </button>
        </div>
      )}
      {doc.paid ? null : pay ? (
        <p className="note-line">{PRODUCT_NAME} doesn&apos;t charge cards. Your pay link takes the payment.</p>
      ) : (
        <p className="note-line">
          {PRODUCT_NAME} doesn&apos;t charge cards, and no pay link is set up.{" "}
          <button className="text-btn" type="button" onClick={onConnections}>
            Add your Venmo, Cash App, Stripe, or Square link
          </button>
        </p>
      )}
      {recording && !doc.paid ? (
        <form
          className="card-form"
          onSubmit={(event) => {
            event.preventDefault();
            const recorded = recordCardPayment({ last4 });
            if ("error" in recorded) {
              setCardError(recorded.error);
              return;
            }
            onCard(job.id, recorded.last4);
            setLast4("");
            setCardError("");
            setRecording(false);
          }}
        >
          <p className="note-line">Take the card in your reader or pay link first. This only writes it in the book.</p>
          <input aria-label="Last four on the card" inputMode="numeric" maxLength={4} placeholder="Last four" value={last4} onChange={(event) => setLast4(event.target.value)} />
          {cardError ? <p className="warn">{cardError}</p> : null}
          <button className="primary" type="submit">
            Record {doc.total} paid by card
          </button>
        </form>
      ) : null}
    </section>
  );
}

export function ReviewsScreen({
  reviews,
  askName,
  onAsk,
  onSave,
  onHome,
  onBack,
}: {
  reviews: { name: string; line: string }[];
  askName: string;
  onAsk: () => void;
  onSave: (name: string, line: string) => void;
  onHome: () => void;
  onBack: () => void;
}) {
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  return (
    <section className="today">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>Reviews</h2>
      {reviews.length === 0 ? <p className="empty">{EMPTY.review}</p> : null}
      {reviews.map((review) => (
        <article className="home-row" key={`${review.name}-${review.line}`}>
          <div>
            <h4>{review.name}</h4>
            <p>{review.line}</p>
          </div>
        </article>
      ))}
      {askName ? (
        <button className="secondary" type="button" onClick={onAsk}>
          Ask {askName.split(" ")[0]}
        </button>
      ) : null}
      <form
        className="intake"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() === "" || line.trim() === "") return;
          onSave(name.trim(), line.trim());
          setName("");
          setLine("");
        }}
      >
        <p className="step-label">Enter a review you already have</p>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" aria-label="Review name" />
        <input value={line} onChange={(event) => setLine(event.target.value)} placeholder="What they said" aria-label="What they said" />
        <button className="secondary" type="submit">
          Save the review
        </button>
      </form>
    </section>
  );
}

export function PostsScreen({
  posts,
  posted,
  instagram,
  facebook,
  onPost,
  onCopy,
  onHome,
  onBack,
  photoUrl,
}: {
  posts: DeskPost[];
  posted: string[];
  instagram?: string;
  facebook?: string;
  onPost: (title: string) => void;
  onCopy: (body: string) => void;
  onHome: () => void;
  onBack: () => void;
  photoUrl?: (id: string) => string | null;
}) {
  const [sheet, setSheet] = useState<DeskPost | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const lookup = photoUrl ?? (() => null);
  const where = [instagram ? "Instagram" : "", facebook ? "Facebook" : ""].filter(Boolean);
  async function publish(post: DeskPost) {
    onPost(post.title);
    const share = navigator.share?.bind(navigator);
    const file = await pairFile(post, lookup);
    if (share) {
      try {
        const payload: ShareData = { title: post.title, text: post.body };
        if (file && navigator.canShare?.({ files: [file] })) payload.files = [file];
        await share(payload);
        setSheet(null);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setSheet(post);
  }
  return (
    <section className="today">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>Marketing</h2>
      {posts.map((post) => {
        const live = posted.includes(post.title);
        return (
          <article key={post.title}>
            <h3>{post.title}</h3>
            <p className="say">{post.body}</p>
            {post.afterId && (lookup(post.afterId) || (post.beforeId && lookup(post.beforeId))) ? (
              <div className="grid two">
                {post.beforeId && lookup(post.beforeId) ? <img src={lookup(post.beforeId) ?? ""} alt="Before" /> : null}
                {lookup(post.afterId) ? <img src={lookup(post.afterId) ?? ""} alt="After" /> : null}
              </div>
            ) : null}
            {live ? <p className="note-line">Posted.</p> : null}
            <div className="row-actions">
              {where.length === 0 ? (
                <button className="primary" type="button" onClick={() => onCopy(post.body)}>
                  Copy
                </button>
              ) : preview === post.title ? (
                <>
                  <p className="note-line">This will post to {where.join(" and ")}.</p>
                  <button className="primary" type="button" onClick={() => void publish(post)}>
                    {live ? "Share it" : "Post it"}
                  </button>
                </>
              ) : (
                <button className="primary" type="button" onClick={() => setPreview(post.title)}>
                  Preview
                </button>
              )}
              {where.length > 0 ? (
                <button className="text-btn" type="button" onClick={() => onCopy(post.body)}>
                  Copy
                </button>
              ) : null}
            </div>
            {sheet?.title === post.title ? (
              <div className="publish-sheet row-actions">
                <a className="secondary" href={instagram || "https://www.instagram.com/"} target="_blank" rel="noopener noreferrer">
                  Instagram
                </a>
                <a className="secondary" href={facebook || "https://www.facebook.com/"} target="_blank" rel="noopener noreferrer">
                  Facebook
                </a>
                <a className="secondary" href={`sms:?&body=${encodeURIComponent(post.body)}`}>
                  Text it
                </a>
              </div>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}

async function pairFile(post: DeskPost, photoUrl: (id: string) => string | null): Promise<File | null> {
  const after = post.afterId ? photoUrl(post.afterId) : null;
  if (!after) return null;
  const before = post.beforeId ? photoUrl(post.beforeId) : null;
  const urls = [before, after].filter((url): url is string => Boolean(url));
  const images = await Promise.all(urls.map(loadPostImage));
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#FBF7EE";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const slot = canvas.width / images.length;
  images.forEach((image, index) => {
    const scale = Math.max(slot / image.width, canvas.height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(index * slot, 0, slot, canvas.height);
    ctx.clip();
    ctx.drawImage(image, index * slot + (slot - w) / 2, (canvas.height - h) / 2, w, h);
    ctx.restore();
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((made) => resolve(made), "image/jpeg", 0.9));
  return blob ? new File([blob], "before-after.jpg", { type: "image/jpeg" }) : null;
}

function loadPostImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That photo didn't load."));
    image.src = url;
  });
}
