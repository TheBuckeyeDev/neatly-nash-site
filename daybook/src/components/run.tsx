"use client";

import { useState } from "react";
import { openBook, type SavedJob } from "../lib/book";
import { textOnPhone } from "../lib/handoff";
import { MATERIALS, SPACES, formatMoney, type Settings } from "../lib/pricing";
import {
  RUN_PROMISE,
  addItem,
  billedCents,
  itemCost,
  itemSpent,
  listCents,
  markApproved,
  markBought,
  markSent,
  runFromVisit,
  runMessage,
  runOf,
  runState,
  runStatus,
  setItemQty,
  itemPaid,
  returnedCents,
  setReturned,
  setSpent,
  spentCents,
  type ProductRun,
} from "../lib/run";

type RunJob = Pick<SavedJob, "id" | "clientName" | "phone" | "email" | "serviceName" | "lines" | "materialsCents" | "run" | "visit">;

export function ProductRunPanel({
  job,
  settings,
  today,
  onSaved,
}: {
  job: RunJob;
  settings: Settings;
  today: string;
  onSaved: (job: SavedJob) => void;
}) {
  const [message, setMessage] = useState("");
  const run = runOf(job);
  const state = runState(run);
  const first = job.clientName.trim().split(/\s+/)[0] || "them";
  const room = SPACES.find((space) => space.id === job.visit?.spaceIds[0])?.name ?? job.serviceName;
  const text = runMessage(run, job.clientName, settings.businessName, room);
  const sms = textOnPhone(job.phone, text);
  const mail = job.email.trim()
    ? `mailto:${encodeURIComponent(job.email.trim())}?subject=${encodeURIComponent(`The list for the ${room.toLowerCase()}`)}&body=${encodeURIComponent(text)}`
    : null;
  const missing = MATERIALS.filter((item) => !run.items.some((line) => line.id === item.id));

  function save(next: ProductRun, note = "") {
    const saved = openBook().saveRun(job.id, next, today);
    if (!saved) {
      setMessage("That job isn't in the book.");
      return;
    }
    if ("error" in saved) {
      setMessage(saved.error);
      return;
    }
    setMessage(note);
    onSaved(saved.job);
  }

  async function copyList() {
    try {
      await navigator.clipboard.writeText(text);
      save(markSent(run, today), `Copied. Paste it to ${first}.`);
    } catch {
      setMessage("The list didn't copy.");
    }
  }

  if (state === "empty") {
    return (
      <div className="run">
        <p className="step-label">The product run</p>
        <p className="note-line">{runStatus(run, job.clientName)}</p>
        {job.visit ? (
          <div className="row-actions">
            <button
              className="secondary"
              type="button"
              onClick={() => save(runFromVisit(job.visit!, settings, run.quotedCents), "Look it over, then send it.")}
            >
              Start the list from the {room.toLowerCase()}
            </button>
          </div>
        ) : null}
        {message ? <p className="note">{message}</p> : null}
      </div>
    );
  }

  return (
    <div className="run">
      <p className="step-label">The product run</p>
      <p className="note-line">{runStatus(run, job.clientName)}</p>
      <ol className="run-list">
        {run.items.map((item, index) => (
          <li className={item.bought ? "run-item bought" : "run-item"} key={`${item.id}-${index}`}>
            <label className="run-check">
              <input
                type="checkbox"
                checked={item.bought}
                aria-label={`Bought ${item.label}`}
                onChange={(event) => save(markBought(run, index, event.target.checked))}
              />
              <span>{item.label}</span>
            </label>
            {item.bought ? (
              <span className="run-qty">{item.qty}</span>
            ) : (
              <div className="stepper">
                <button type="button" aria-label={`One fewer ${item.label}`} onClick={() => save(setItemQty(run, index, item.qty - 1))}>
                  −
                </button>
                <strong>{item.qty}</strong>
                <button type="button" aria-label={`One more ${item.label}`} onClick={() => save(setItemQty(run, index, item.qty + 1))}>
                  +
                </button>
              </div>
            )}
            {item.bought ? (
              <label className="run-spent">
                <span className="sr">Spent on {item.label}</span>
                <input
                  key={`${item.spentCents ?? "estimate"}`}
                  inputMode="decimal"
                  defaultValue={(itemSpent(item) / 100).toFixed(2)}
                  onBlur={(event) => {
                    const dollars = Number(event.target.value.replace(/[$,]/g, ""));
                    if (!Number.isFinite(dollars) || dollars < 0) {
                      setMessage("Enter what the receipt says.");
                      return;
                    }
                    const cents = Math.round(dollars * 100);
                    if (cents !== itemSpent(item)) save(setSpent(run, index, cents));
                  }}
                />
              </label>
            ) : (
              <span className="run-cost">{formatMoney(itemCost(item))}</span>
            )}
          </li>
        ))}
      </ol>
      {missing.length > 0 && run.items.length < 24 ? (
        <label className="run-add">
          <span className="sr">Add to the list</span>
          <select
            value=""
            onChange={(event) => {
              if (event.target.value) save(addItem(run, event.target.value, settings));
            }}
          >
            <option value="">Add to the list</option>
            {missing.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <p className="say">
        List {formatMoney(listCents(run))} · Spent {formatMoney(spentCents(run))} · On the invoice {formatMoney(billedCents(run))}
      </p>
      {run.items.some((item) => item.bought) ? (
        <details className="fold">
          <summary>Return what we didn&apos;t use</summary>
          {run.items.map((item, index) =>
            item.bought ? (
              <label className="run-return" key={`return-${item.id}-${index}`}>
                <span>Back from {item.label.toLowerCase()}</span>
                <input
                  key={`${item.returnedCents ?? 0}`}
                  inputMode="decimal"
                  defaultValue={((item.returnedCents ?? 0) / 100).toFixed(2)}
                  aria-label={`Refund for ${item.label}`}
                  onBlur={(event) => {
                    const dollars = Number(event.target.value.replace(/[$,]/g, ""));
                    if (!Number.isFinite(dollars) || dollars < 0) {
                      setMessage("Enter what the refund says.");
                      return;
                    }
                    const cents = Math.min(Math.round(dollars * 100), itemPaid(item));
                    if (cents !== (item.returnedCents ?? 0)) {
                      save(setReturned(run, index, cents), cents > 0 ? `${formatMoney(cents)} back. It comes off ${first}'s invoice.` : "");
                    }
                  }}
                />
              </label>
            ) : null,
          )}
          <p className="note-line">
            {returnedCents(run) > 0
              ? `${formatMoney(returnedCents(run))} back so far. The invoice uses what you kept.`
              : "Took back a bin or two? Enter the refund and it comes off the invoice."}
          </p>
        </details>
      ) : null}
      {run.ownedCreditCents > 0 ? <p className="note-line">{formatMoney(run.ownedCreditCents)} off for what they already own.</p> : null}
      {run.items.some((item) => item.bought) && !run.approvedOn ? (
        <p className="note-line">Bought before {first} said yes to the list.</p>
      ) : null}
      {state === "draft" || state === "sent" ? (
        <div className="row-actions">
          {sms ? (
            <a className="secondary" href={sms} onClick={() => save(markSent(run, today), `The list is on its way to ${first}.`)}>
              {state === "sent" ? "Text it again" : `Text ${first} the list`}
            </a>
          ) : null}
          {mail ? (
            <a className="secondary" href={mail} onClick={() => save(markSent(run, today), `The list is on its way to ${first}.`)}>
              {state === "sent" ? "Email it again" : "Email the list"}
            </a>
          ) : null}
          <button className="secondary" type="button" onClick={() => void copyList()}>
            Copy the list
          </button>
          {state === "sent" ? (
            <button className="secondary" type="button" onClick={() => save(markApproved(run, today), `${first} said yes. Go shopping.`)}>
              {first} said yes
            </button>
          ) : null}
        </div>
      ) : null}
      {state === "draft" ? <p className="note-line">{RUN_PROMISE}</p> : null}
      {message ? <p className="note">{message}</p> : null}
    </div>
  );
}
