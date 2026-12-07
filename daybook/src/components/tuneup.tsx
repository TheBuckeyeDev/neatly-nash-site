"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDays, formatMoney, type Settings } from "../lib/pricing";
import { longDate, tuneUpLinks, tuneUpOffer, type TuneUpJob } from "../lib/tuneup";

export function TuneUpCard({
  job,
  settings,
  today,
  taken,
  onAddName,
  onSent,
  onClose,
}: {
  job: TuneUpJob;
  settings: Settings;
  today: string;
  taken: string[];
  onAddName: () => void;
  onSent: (kind: "text" | "mail", body: string, on: string, cents: number) => void;
  onClose: () => void;
}) {
  const [on, setOn] = useState("");
  const [message, setMessage] = useState("");
  const card = useRef<HTMLElement>(null);
  const result = useMemo(() => tuneUpOffer(job, settings, { today, taken, on }), [job, settings, today, taken, on]);
  const first = job.clientName.trim().split(/\s+/)[0] || job.clientName;

  useEffect(() => {
    card.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  }, []);

  if (!result.ok) {
    return (
      <article className="tune-up" ref={card} aria-label="Tune-up offer">
        <p className="today-wait">{first} is done</p>
        <p className="say">{result.error}</p>
        <button className="text-btn" type="button" onClick={onClose}>
          Not now
        </button>
      </article>
    );
  }

  const { offer } = result;
  const links = offer.handoff ? tuneUpLinks(offer.handoff) : null;
  const body = offer.handoff?.spoken.join("\n") ?? "";
  const primary = links?.text ? "text" : links?.mail ? "mail" : null;

  function downloadCalendar() {
    if (!links?.file) return;
    const blob = new Blob([links.file.body], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = links.file.filename;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Calendar file downloaded. Open it to pencil in the tune-up.");
  }

  return (
    <article className="tune-up" ref={card} aria-label="Tune-up offer">
      <p className="today-wait">{first} is done</p>
      <h3>Offer a Seasonal Tune-Up</h3>
      <div className="tune-up-price">
        <p className="say">
          {formatDays(offer.quote.laborDays)}
          {offer.quote.travelCents > 0 ? `, with ${formatMoney(offer.quote.travelCents)} travel` : ""}
        </p>
        <strong className="money">{formatMoney(offer.quote.totalCents)}</strong>
      </div>
      <p className="note-line">From your rates. A tune-up moves halfway with how full the space was.</p>
      <label className="tune-up-day">
        Come back
        <input
          type="date"
          value={offer.scheduledOn}
          min={today}
          aria-label={`Tune-up day for ${job.clientName}`}
          onChange={(event) => setOn(event.target.value)}
        />
      </label>
      <p className="note-line">
        {offer.scheduledOn === offer.suggestedOn
          ? `Suggested ${longDate(offer.suggestedOn)}, about three months out.`
          : `Suggested was ${longDate(offer.suggestedOn)}.`}
      </p>

      {offer.handoff ? (
        <>
          <p className="step-label">What {first} reads</p>
          <blockquote className="tune-up-text">
            {offer.handoff.spoken.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </blockquote>
          <div className="row-actions">
            {links?.text ? (
              <a
                className={primary === "text" ? "primary" : "secondary"}
                href={links.text}
                onClick={() => onSent("text", body, offer.scheduledOn, offer.quote.totalCents)}
              >
                Text it
              </a>
            ) : null}
            {links?.mail ? (
              <a
                className={primary === "mail" ? "primary" : "secondary"}
                href={links.mail}
                onClick={() => onSent("mail", body, offer.scheduledOn, offer.quote.totalCents)}
              >
                Email it
              </a>
            ) : null}
            {links?.google ? (
              <a className="secondary" href={links.google} target="_blank" rel="noopener noreferrer">
                Google Calendar
              </a>
            ) : null}
            {links?.file ? (
              <button className="secondary" type="button" onClick={downloadCalendar}>
                This phone
              </button>
            ) : null}
          </div>
          {!primary ? <p className="note-line">Add a phone or an email for {first} to send it.</p> : null}
        </>
      ) : (
        <>
          <p className="note-line">Clients see your business name on the offer. Save it in Rates and settings, and I'll bring you back here.</p>
          <div className="row-actions">
            <button className="primary" type="button" onClick={onAddName}>
              Add your business name
            </button>
          </div>
        </>
      )}
      {message ? <p className="empty">{message}</p> : null}
      <button className="text-btn" type="button" onClick={onClose}>
        Not now
      </button>
    </article>
  );
}
