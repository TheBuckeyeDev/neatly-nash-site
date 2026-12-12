"use client";

import { useMemo, useState } from "react";
import { CHIME_PAY_PAGE, chimeSign, payInstruction, paymentUrl, type Connections } from "../lib/connections";
import {
  NEATLY_NASH_KIT,
  TERMS,
  bookingTerms,
  clientEstimate,
  depositCents,
  estimateLines,
  type ClientEstimate,
  type EstimateJob,
} from "../lib/estimate";
import { mailtoQuote, quoteBody, smsQuote, type Handoff } from "../lib/handoff";
import { quoteToken } from "../lib/quote-link";
import type { Settings } from "../lib/pricing";
import css from "./estimate.module.css";
import { usePayHref } from "./pay";

type Job = EstimateJob & { phone: string; email: string };

export function EstimateScreen({
  job,
  jobs,
  settings,
  connections,
  photos,
  today,
  onBack,
  onSent,
  onOpenConnections,
}: {
  job: Job;
  jobs: readonly Pick<EstimateJob, "status" | "scheduledOn">[];
  settings: Settings;
  connections: Connections;
  photos: string[];
  today: string;
  onBack: () => void;
  onSent: (how: "picture" | "text" | "email") => void;
  onOpenConnections: () => void;
}) {
  const [offerAddOn, setOfferAddOn] = useState(false);
  const [message, setMessage] = useState("");
  const [drawing, setDrawing] = useState(false);
  const business = settings.businessName.trim();
  const base: Handoff = {
    clientName: job.clientName,
    email: job.email,
    phone: job.phone,
    town: job.town,
    serviceName: job.serviceName,
    scheduledOn: "",
    spoken: [],
    totalCents: depositCents(job.totalCents, settings.depositPercent),
    businessName: business,
  };
  const pasted = paymentUrl(connections, base);
  const provider = connections.payWith === "stripe" || connections.payWith === "square" ? connections.payWith : null;
  const { href: payUrl, making } = usePayHref({
    href: pasted,
    note: null,
    mint: provider
      ? { provider, ref: `${job.id}:deposit`, cents: depositCents(job.totalCents, settings.depositPercent), label: `Deposit, ${job.serviceName}` }
      : null,
  });
  const payNote = payUrl ? null : payInstruction(connections, base.totalCents);
  const chime = chimeSign(connections);
  const estimate = useMemo(
    () => clientEstimate({ job, settings, jobs, today, payUrl, offerAddOn }),
    [job, settings, jobs, today, payUrl, offerAddOn],
  );
  const handoff: Handoff = {
    ...base,
    spoken: estimateLines(estimate),
    totalCents: job.laborCents,
    deposit: { cents: estimate.depositCents, payUrl, payNote, terms: `${TERMS} Through ${estimate.goodThrough}.` },
  };
  const first = job.clientName.trim().split(/\s+/)[0] || "they";
  const text = job.phone.replace(/\D/g, "").length >= 10 ? smsQuote(handoff) : null;
  const mail = job.email.includes("@") ? mailtoQuote(handoff) : null;

  async function copyQuote() {
    const token = quoteToken({
      who: first,
      business: business || "Neatly OS",
      service: job.serviceName || "The visit",
      totalCents: job.totalCents,
      depositCents: depositCents(job.totalCents, settings.depositPercent),
      terms: bookingTerms(settings),
      payUrl: payUrl && payUrl.startsWith("https://") ? payUrl : "",
    });
    const link = `${window.location.origin}${window.location.pathname}#q=${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied. They can open it without an account.");
    } catch {
      setMessage(link);
    }
  }

  async function sendPicture() {
    setDrawing(true);
    setMessage("");
    try {
      const blob = await drawEstimate(estimate, photos, payNote);
      const name = `${slug(business) || "estimate"}-${slug(job.clientName) || "client"}.png`;
      const file = new File([blob], name, { type: "image/png" });
      const body = quoteBody(handoff);
      const share = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (share.share && share.canShare?.({ files: [file] })) {
        await share.share({ files: [file], text: body, title: `${business} estimate` });
        setMessage(`Sent to ${first}.`);
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
        setMessage("The picture is saved. Attach it to the text.");
      }
      onSent("picture");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") setMessage("");
      else setMessage("The picture didn't draw. Send the text instead.");
    } finally {
      setDrawing(false);
    }
  }

  return (
    <section className="stage">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
      </div>
      <h2>The estimate</h2>
      <p className="say">This is what {first} sees.</p>

      <article className={css.sheet} aria-label={`Estimate for ${job.clientName}`}>
        <p className={css.business}>{estimate.business}</p>
        <p className={css.made}>{estimate.madeFor}</p>
        {photos.length > 0 ? (
          <div className={css.photos}>
            {photos.map((photo, index) => (
              <img key={`${index}-${photo.slice(-12)}`} src={photo} alt={`${job.clientName}'s space, photo ${index + 1}`} />
            ))}
          </div>
        ) : null}
        <ol className={css.spaces}>
          {estimate.spaces.map((space) => (
            <li key={space.number}>
              <span className={css.num}>{space.number}</span>
              <h3>{space.title}</h3>
              <p>{space.sentence}</p>
            </li>
          ))}
        </ol>
        {estimate.promise ? <p className={css.promise}>{estimate.promise}</p> : null}
        <div className={css.number}>
          <p className={css.total}>{estimate.total}</p>
          <p className={css.breakdown}>{estimate.breakdown.join(" · ")}</p>
        </div>
        {estimate.ranges.length > 0 ? (
          <ul className={css.spaces}>
            {estimate.ranges.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        {estimate.addOn ? <p className={css.addon}>{estimate.addOn.line}</p> : null}
        <div className={css.terms}>
          <p>
            <strong>{estimate.terms}</strong>
          </p>
          <p>
            {estimate.deposit} holds the day. Through {estimate.goodThrough}.
          </p>
          {payUrl ? (
            <a className={css.pay} href={payUrl} target="_blank" rel="noopener noreferrer">
              Pay {estimate.deposit} to hold the day
            </a>
          ) : payNote && chime ? (
            <>
              <a className={css.pay} href={CHIME_PAY_PAGE} target="_blank" rel="noopener noreferrer">
                Pay {estimate.deposit} to {chime} on Chime
              </a>
              <p>Chime Pay Anyone works from a Chime account.</p>
            </>
          ) : null}
          {estimate.openDays.length > 0 ? <p>Open: {estimate.openDays.join(" or ")}.</p> : null}
        </div>
      </article>

      <div className={css.controls}>
        <label className={css.check}>
          <input type="checkbox" checked={offerAddOn} onChange={(event) => setOfferAddOn(event.target.checked)} />
          <span>Offer one add-on</span>
        </label>
        <button className="primary wide" type="button" onClick={() => void sendPicture()} disabled={drawing || making}>
          {drawing ? "Getting it ready…" : making ? "Making the pay link…" : `Send it to ${first}`}
        </button>
        <div className="day-quiet">
          <button className="text-btn" type="button" onClick={() => void copyQuote()}>
            Copy the client link
          </button>
          {text && !making ? (
            <a className="text-btn" href={text} onClick={() => onSent("text")}>
              Send as a text
            </a>
          ) : null}
          {mail && !making ? (
            <a className="text-btn" href={mail} onClick={() => onSent("email")}>
              Send as an email
            </a>
          ) : null}
          {payUrl || payNote || making ? null : (
            <button className="text-btn" type="button" onClick={onOpenConnections}>
              Add a pay link
            </button>
          )}
        </div>
        {message ? <p className="note-line">{message}</p> : null}
      </div>
    </section>
  );
}

const WIDTH = 1080;
const PAD = 72;

/** The same page, drawn as one picture for a text. */
async function drawEstimate(estimate: ClientEstimate, photos: string[], payNote: string | null): Promise<Blob> {
  const kit = NEATLY_NASH_KIT;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = 4200;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas.");
  if ("fonts" in document) await document.fonts.ready;
  ctx.fillStyle = kit.ground;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "top";
  let y = PAD;
  const inner = WIDTH - PAD * 2;

  const write = (text: string, font: string, color: string, size: number, lead = 1.4, x = PAD, width = inner) => {
    ctx.font = font;
    ctx.fillStyle = color;
    for (const line of wrap(ctx, text, width)) {
      ctx.fillText(line, x, y);
      y += size * lead;
    }
  };
  const rule = () => {
    y += 22;
    ctx.fillStyle = kit.hairline;
    ctx.fillRect(PAD, y, inner, 2);
    y += 30;
  };

  write(estimate.business, `500 76px ${kit.display}`, kit.ink, 76, 1.1);
  y += 8;
  write(estimate.madeFor.toUpperCase(), `400 28px ${kit.body}`, "#7b654d", 28);

  const shots = photos.slice(0, 4);
  if (shots.length > 0) {
    y += 30;
    const gap = 16;
    const across = Math.min(shots.length, 2);
    const w = (inner - gap * (across - 1)) / across;
    const h = (w * 5) / 4;
    for (let index = 0; index < shots.length; index += 1) {
      const image = await loadImage(shots[index]);
      const x = PAD + (index % across) * (w + gap);
      const top = y + Math.floor(index / across) * (h + gap);
      drawCover(ctx, image, x, top, w, h);
    }
    y += Math.ceil(shots.length / across) * (h + gap) - gap;
  }

  for (const space of estimate.spaces) {
    rule();
    const top = y;
    write(space.number, `400 30px ${kit.body}`, kit.accent, 30);
    y = top;
    write(space.title, `500 40px ${kit.body}`, kit.ink, 40, 1.3, PAD + 80, inner - 80);
    write(space.sentence, `400 34px ${kit.body}`, kit.ink, 34, 1.45, PAD + 80, inner - 80);
  }
  if (estimate.promise) {
    rule();
    write(estimate.promise, `400 34px ${kit.body}`, kit.ink, 34);
  }
  rule();
  write(estimate.total, `500 132px ${kit.display}`, kit.ink, 132, 1.05);
  y += 6;
  write(estimate.breakdown.join(" · "), `400 28px ${kit.body}`, "#7b654d", 28);
  if (estimate.addOn) {
    rule();
    write(estimate.addOn.line, `400 34px ${kit.body}`, kit.ink, 34);
  }
  rule();
  write(estimate.terms, `500 36px ${kit.body}`, kit.ink, 36);
  write(`${estimate.deposit} holds the day. Through ${estimate.goodThrough}.`, `400 34px ${kit.body}`, kit.ink, 34);
  if (payNote) write(payNote, `400 34px ${kit.body}`, kit.ink, 34);
  if (estimate.openDays.length > 0) write(`Open: ${estimate.openDays.join(" or ")}.`, `400 34px ${kit.body}`, kit.ink, 34);
  y += PAD - 20;

  const out = document.createElement("canvas");
  out.width = WIDTH;
  out.height = Math.ceil(y);
  out.getContext("2d")?.drawImage(canvas, 0, 0);
  return new Promise((resolve, reject) => out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture."))), "image/png"));
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A photo didn't load."));
    image.src = src;
  });
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}
