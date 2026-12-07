"use client";

import { useState } from "react";
import { invoiceDocument, type InvoiceJob } from "../lib/invoice";
import { monthOf } from "../lib/month";
import type { DeskPost } from "../lib/posts";
import { threadFor, type ThreadMessage } from "../lib/thread";
import { callUrl, spokenDate } from "../lib/connections";
import { chargeCard } from "../lib/card";
import { textOnPhone } from "../lib/handoff";
import { spokenSpan } from "../lib/when";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function MonthScreen({
  today,
  jobs,
  onHome,
  onBack,
  onBook,
}: {
  today: string;
  jobs: { id: string; clientName: string; scheduledOn: string | null; startsAt?: string | null; endsAt?: string | null; status: string; town: string; serviceName: string }[];
  onHome: () => void;
  onBack: () => void;
  onBook: (jobId: string, date: string, startsAt: string, endsAt: string) => void;
}) {
  const [startsAt, setStartsAt] = useState("09:00");
  const [endsAt, setEndsAt] = useState("17:00");
  const marks = jobs
    .filter((job) => job.scheduledOn && (job.status === "booked" || job.status === "in_progress" || job.status === "done"))
    .map((job) => ({ date: job.scheduledOn ?? "", name: job.clientName }));
  const month = monthOf(today, marks);
  const nextVisit = jobs.find((job) => job.scheduledOn && job.scheduledOn >= today && (job.status === "booked" || job.status === "in_progress"));
  const [selected, setSelected] = useState(nextVisit?.scheduledOn || today);
  const visiting = jobs.filter((job) => job.scheduledOn === selected && (job.status === "booked" || job.status === "in_progress" || job.status === "done"));
  const waiting = jobs.filter((job) => (job.status === "quoted" || job.status === "walkthrough") && !job.scheduledOn);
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
      {visiting.length === 0 ? <p className="empty">Nothing this day.</p> : null}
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
  businessName = "Sortlight",
  calling = false,
  callNote = "",
  onCallNote,
  onEnd,
  onHome,
  onBack,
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
        {thread.length === 0 ? <p className="empty">No message yet.</p> : null}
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
          if (draft.trim() === "") return;
          onSend(person.id, draft.trim());
        }}
      >
        <input value={draft} onChange={(event) => onDraft(event.target.value)} placeholder="Write a text" aria-label="Write a text" />
        <button className="primary" type="submit">
          Send
        </button>
      </form>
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
      {callUrl(person.phone) ? (
        <div className="row-actions">
          <a className="secondary" href={callUrl(person.phone) ?? undefined} onClick={() => onLeave?.(person.id, "call", `Called ${person.name} on the phone.`)}>
            Call on the phone
          </a>
          <a
            className="secondary"
            href={
              textOnPhone(
                person.phone,
                draft.trim() || `Hi ${person.name.split(" ")[0]}, this is ${businessName}.`,
              ) ?? undefined
            }
            onClick={() =>
              onLeave?.(
                person.id,
                "text",
                draft.trim() || `Hi ${person.name.split(" ")[0]}, this is ${businessName}.`,
              )
            }
          >
            Text on the phone
          </a>
        </div>
      ) : null}
    </section>
  );
}

export function InvoiceScreen({
  jobs,
  selectedId,
  businessName,
  today,
  onOpen,
  onSend,
  onPaid,
  onCard,
  onHome,
  onBack,
}: {
  jobs: InvoiceJob[];
  selectedId: string | null;
  businessName: string;
  today: string;
  onOpen: (jobId: string) => void;
  onSend: (jobId: string, text: string) => void;
  onPaid: (jobId: string) => void;
  onCard: (jobId: string, last4: string) => void;
  onHome: () => void;
  onBack: () => void;
}) {
  const [taking, setTaking] = useState(false);
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [zip, setZip] = useState("");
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
        {jobs.length === 0 ? <p className="empty">No invoice yet.</p> : null}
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
        <p className="step-label">{doc.business}</p>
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
          <button className="primary" type="button" onClick={() => setTaking((open) => !open)}>
            Take a card
          </button>
          <button className="text-btn" type="button" onClick={() => onPaid(job.id)}>
            Mark paid
          </button>
        </div>
      )}
      {taking && !doc.paid ? (
        <form
          className="card-form"
          onSubmit={(event) => {
            event.preventDefault();
            const charged = chargeCard({ number, expiry, cvc, zip }, today);
            if ("error" in charged) {
              setCardError(charged.error);
              return;
            }
            onCard(job.id, charged.last4);
            setNumber("");
            setExpiry("");
            setCvc("");
            setZip("");
            setCardError("");
            setTaking(false);
          }}
        >
          <input aria-label="Card number" inputMode="numeric" autoComplete="cc-number" placeholder="Card number" value={number} onChange={(event) => setNumber(event.target.value)} />
          <input aria-label="Expiry" autoComplete="cc-exp" placeholder="MM/YY" value={expiry} onChange={(event) => setExpiry(event.target.value)} />
          <input aria-label="Security code" inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" value={cvc} onChange={(event) => setCvc(event.target.value)} />
          <input aria-label="ZIP" inputMode="numeric" autoComplete="postal-code" placeholder="ZIP" value={zip} onChange={(event) => setZip(event.target.value)} />
          {cardError ? <p className="warn">{cardError}</p> : null}
          <button className="primary" type="submit">
            Charge {doc.total}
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
      {reviews.length === 0 ? <p className="empty">No review yet.</p> : null}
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
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" aria-label="Review name" />
        <input value={line} onChange={(event) => setLine(event.target.value)} placeholder="What they said" aria-label="What they said" />
        <button className="primary" type="submit">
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
}: {
  posts: DeskPost[];
  posted: string[];
  instagram?: string;
  facebook?: string;
  onPost: (title: string) => void;
  onCopy: (body: string) => void;
  onHome: () => void;
  onBack: () => void;
}) {
  const [sheet, setSheet] = useState<DeskPost | null>(null);
  async function publish(post: DeskPost) {
    onPost(post.title);
    const share = navigator.share?.bind(navigator);
    if (share) {
      try {
        await share({ title: post.title, text: post.body });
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
            {live ? <p className="note-line">Posted.</p> : null}
            <div className="row-actions">
              <button className="primary" type="button" onClick={() => void publish(post)}>
                {live ? "Share it" : "Post it"}
              </button>
              <button className="text-btn" type="button" onClick={() => onCopy(post.body)}>
                Copy
              </button>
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
