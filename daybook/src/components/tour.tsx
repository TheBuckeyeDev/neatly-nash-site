"use client";

import { useEffect, useState } from "react";
import { TOUR_BEATS, markTourSeen, tourSeen } from "../lib/tour";

/** Four short beats, the first time she opens Price a job. Skip and Done both dismiss it. */
export function PriceTour({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof localStorage === "undefined") return;
    if (!tourSeen(localStorage)) setOpen(true);
  }, []);

  if (!open) return null;
  const beat = TOUR_BEATS[Math.min(step, TOUR_BEATS.length - 1)] ?? TOUR_BEATS[0];
  const last = step >= TOUR_BEATS.length - 1;

  function dismiss() {
    if (typeof localStorage !== "undefined") markTourSeen(localStorage);
    setOpen(false);
  }

  return (
    <aside className="price-tour" aria-label="A short tour">
      <p className="step-label">{beat.title}</p>
      <p>{beat.line}</p>
      <p className="note-line">
        {Math.min(step, TOUR_BEATS.length - 1) + 1} of {TOUR_BEATS.length}
      </p>
      <div className="step-nav">
        <button className="text-btn" type="button" onClick={dismiss}>
          Skip
        </button>
        {last ? (
          <button className="primary" type="button" onClick={dismiss}>
            Done
          </button>
        ) : (
          <button className="primary" type="button" onClick={() => onStep(step + 1)}>
            Next
          </button>
        )}
      </div>
    </aside>
  );
}
