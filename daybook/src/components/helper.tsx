"use client";

import { spokenDate } from "../lib/connections";
import type { HelperVisit } from "../lib/crew";
import { helperEmpty } from "../lib/empty";
import { LegalLinks } from "./legal";
import { spokenSpan } from "../lib/when";

export function visitWhen(visit: Pick<HelperVisit, "day" | "startsAt" | "endsAt">): string {
  if (!visit.day) return "No day yet";
  const span = spokenSpan(visit.startsAt, visit.endsAt);
  return span ? `${spokenDate(visit.day)}, ${span}` : spokenDate(visit.day);
}

/** A helper's whole app: their visits, read-only, and one button. */
export function HelperScreen({
  name,
  owner,
  visits,
  justDone,
  onDone,
  onUndo,
  onSwitch,
  onLegal,
}: {
  name: string;
  owner: string;
  visits: HelperVisit[];
  justDone: string | null;
  onDone: (id: string) => void;
  onUndo: (id: string) => void;
  onSwitch: () => void;
  onLegal?: (kind: "privacy" | "terms") => void;
}) {
  const open = visits.filter((visit) => !visit.done || visit.id === justDone);
  const first = name.trim().split(/\s+/)[0] || name;
  const Owner = owner.charAt(0).toUpperCase() + owner.slice(1);
  return (
    <section className="home helper-home">
      <div className="back-row">
        <h2>Your visits</h2>
        <button className="text-btn" type="button" onClick={onSwitch} aria-label={`Signed in as ${name}. Switch`}>
          Switch
        </button>
      </div>
      <p className="note-line">
        {first}, these visits are the ones {owner} passed you, and the prices stay with {owner}.
      </p>
      {open.length === 0 ? (
        <article className="home-next">
          <p className="say">{helperEmpty(owner)}</p>
        </article>
      ) : (
        open.map((visit) => (
          <article className="home-next helper-visit" key={visit.id}>
            <p className="step-label">{visitWhen(visit)}</p>
            <p className="say">{visit.client}</p>
            <p className="note-line">{[visit.rooms.join(", "), visit.town].filter(Boolean).join(" · ")}</p>
            {visit.notes ? <p className="helper-notes">{visit.notes}</p> : null}
            {visit.steps.length > 0 ? (
              <ul className="lines">
                {visit.steps.map((step) => (
                  <li key={`${step.space}-${step.name}`}>
                    {step.done ? "Done" : "Still to do"} · {step.space} · {step.name}
                  </li>
                ))}
              </ul>
            ) : null}
            {visit.done ? (
              <p className="done-line" role="status">
                Marked done. {Owner} will see it.{" "}
                <button className="text-btn" type="button" onClick={() => onUndo(visit.id)}>
                  Undo
                </button>
              </p>
            ) : (
              <button className="primary" type="button" onClick={() => onDone(visit.id)}>
                It&apos;s done
              </button>
            )}
          </article>
        ))
      )}
      {onLegal ? <LegalLinks onPick={onLegal} /> : null}
    </section>
  );
}
