"use client";

import { useState } from "react";
import { openBook, type FeedKind } from "../lib/book";
import { formatMoney } from "../lib/pricing";
import { openPhotos } from "../lib/photo";
import { shrinkPhoto } from "../lib/frames";
import {
  INSTALL_STEPS,
  checklistFor,
  toggleStep,
  withAfter,
  withBefore,
  type InstallStep,
  type SpaceCheck,
} from "../lib/install";
import { stateOf } from "../lib/jobstate";
import { nothingToday, nextVisitAfter, todayStops, type TodayStop } from "../lib/day";

type VisitJob = {
  id: string;
  clientName: string;
  clientId?: string;
  town: string;
  phone: string;
  email: string;
  serviceName: string;
  status: string;
  totalCents: number;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  depositOn?: string | null;
  scheduledOn: string | null;
  startsAt?: string | null;
  notes: string;
  visit?: { spaceIds: string[] };
  checklist?: SpaceCheck[];
  assigneeId?: string | null;
  photoRelease?: string;
};

export function VisitDayMode({
  today,
  jobs,
  baseTown,
  onRefresh,
  onResult,
  onJobDone,
  onRemember,
}: {
  today: string;
  jobs: VisitJob[];
  baseTown: string;
  onRefresh: () => void;
  onResult: (message: string) => void;
  onJobDone: (jobId: string) => void;
  onRemember: (kind: FeedKind, name: string, line: string, clientId?: string, jobId?: string) => void;
}) {
  const stops = todayStops(jobs, today, baseTown);
  const empty = nothingToday(nextVisitAfter(jobs, today));

  if (stops.length === 0) {
    return <p className="say">{empty}</p>;
  }

  return (
    <>
      {stops.map((stop) => {
        const job = jobs.find((item) => item.id === stop.id);
        if (!job) return null;
        return (
          <VisitCard
            key={stop.id}
            stop={stop}
            job={job}
            onRefresh={onRefresh}
            onResult={onResult}
            onJobDone={onJobDone}
            onRemember={onRemember}
          />
        );
      })}
    </>
  );
}

function VisitCard({
  stop,
  job,
  onRefresh,
  onResult,
  onJobDone,
  onRemember,
}: {
  stop: TodayStop;
  job: VisitJob;
  onRefresh: () => void;
  onResult: (message: string) => void;
  onJobDone: (jobId: string) => void;
  onRemember: (kind: FeedKind, name: string, line: string, clientId?: string, jobId?: string) => void;
}) {
  const rooms = checklistFor(job.visit?.spaceIds ?? [], job.checklist ?? [], job.assigneeId ?? "");
  const postOk = job.photoRelease === "post_tag" || job.photoRelease === "post_no_names";

  function saveChecklist(next: SpaceCheck[], startClock: boolean) {
    const patch: { checklist: SpaceCheck[]; startedAt?: string; status?: string } = { checklist: next };
    if (startClock && !job.checklist?.some((row) => row.done.length > 0)) {
      patch.startedAt = new Date().toISOString();
    }
    if (stateOf(job) === "scheduled" && next.some((row) => row.done.length > 0)) patch.status = "in_progress";
    const saved = openBook().updateJob(job.id, patch);
    if (!saved || "error" in saved) onResult(!saved ? "That visit isn't in the book." : saved.error);
    else onRefresh();
  }

  function saveNotes(notes: string) {
    if (notes === job.notes) return;
    const saved = openBook().updateJob(job.id, { notes });
    if (!saved || "error" in saved) onResult(!saved ? "That visit isn't in the book." : saved.error);
    else onRefresh();
  }

  function savePhoto(spaceId: SpaceCheck["spaceId"], file: File) {
    void shrinkPhoto(file).then((url) => {
      const kept = openPhotos().keep(url);
      if (!("id" in kept)) {
        onResult(kept.error);
        return;
      }
      const row = rooms.find((item) => item.spaceId === spaceId);
      const next = row?.beforeId ? withAfter(rooms, spaceId, kept.id) : withBefore(rooms, spaceId, kept.id);
      saveChecklist(next, false);
    });
  }

  return (
    <article className="day-card day-next visit-day">
      <p className="step-label">
        {clockLabel(stop.startsAt)}
        {clockLabel(stop.startsAt) ? " · " : ""}
        {stop.statusText} · {stop.nextAction}
      </p>
      <h3>{stop.clientName}</h3>
      <a className="primary wide" href={stop.mapsUrl} target="_blank" rel="noopener noreferrer">
        {stop.town}
      </a>
      <p>
        {stop.driveMinutes} min from {stop.from}
      </p>
      <p>
        {stop.serviceName}
        {stop.rooms.length > 0 ? ` · ${stop.rooms.join(", ")}` : ""}
      </p>
      {rooms.map((room) => (
        <div key={room.spaceId}>
          <p className="step-label">{stop.rooms[(job.visit?.spaceIds ?? []).indexOf(room.spaceId)] ?? room.spaceId}</p>
          <div className="chips" role="group" aria-label={`${stop.clientName} checklist`}>
            {INSTALL_STEPS.map((step) => (
              <button
                key={step.id}
                type="button"
                aria-pressed={room.done.includes(step.id)}
                onClick={() => saveChecklist(toggleStep(rooms, room.spaceId, step.id as InstallStep), true)}
              >
                {step.name}
              </button>
            ))}
          </div>
          {room.beforeId || room.afterId ? (
            <div className="pair">
              {room.beforeId && openPhotos().get(room.beforeId) ? (
                <img src={openPhotos().get(room.beforeId) ?? ""} alt="Before" />
              ) : null}
              {room.afterId && openPhotos().get(room.afterId) ? (
                <img src={openPhotos().get(room.afterId) ?? ""} alt="After" />
              ) : null}
            </div>
          ) : null}
          <label className="secondary wide file-btn">
            {room.beforeId && room.afterId ? "Before and after saved" : room.beforeId ? "Add the after photo" : "Before / After"}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              aria-label={`Before / After for ${stop.clientName}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) savePhoto(room.spaceId, file);
              }}
            />
          </label>
        </div>
      ))}
      <label className="run-check">
        <input
          type="checkbox"
          checked={postOk}
          onChange={(event) => {
            const saved = openBook().updateJob(job.id, { photoRelease: event.target.checked ? "post_tag" : "dont_post" });
            if (!saved || "error" in saved) onResult(!saved ? "That visit isn't in the book." : saved.error);
            else onRefresh();
          }}
        />
        OK to post
      </label>
      <label>
        Notes
        <textarea aria-label={`Notes for ${stop.clientName}`} defaultValue={stop.notes} onBlur={(event) => saveNotes(event.target.value)} />
      </label>
      <FinishVisit job={job} onRefresh={onRefresh} onResult={onResult} onRemember={onRemember} onJobDone={onJobDone} />
    </article>
  );
}

function FinishVisit({
  job,
  onRefresh,
  onResult,
  onRemember,
  onJobDone,
}: {
  job: VisitJob;
  onRefresh: () => void;
  onResult: (message: string) => void;
  onRemember: (kind: FeedKind, name: string, line: string, clientId?: string, jobId?: string) => void;
  onJobDone: (jobId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.round(job.totalCents / 100)));
  const [depositApplies, setDepositApplies] = useState(Boolean(job.depositOn));

  function finish(event: React.FormEvent) {
    event.preventDefault();
    const dollars = Number(amount.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(dollars) || dollars < 0) {
      onResult("Enter the final amount.");
      return;
    }
    const cents = Math.round(dollars * 100);
    const today = new Date().toISOString().slice(0, 10);
    const laborCents = Math.max(0, cents - job.materialsCents - job.travelCents);
    const saved = openBook().updateJob(job.id, {
      status: "done",
      totalCents: cents,
      laborCents,
      depositOn: depositApplies ? job.depositOn || today : null,
    });
    if (!saved || "error" in saved) {
      onResult(!saved ? "That visit isn't in the book." : saved.error);
      return;
    }
    onRemember("invoice", job.clientName, `Invoice open for ${formatMoney(cents)}.`, job.clientId, job.id);
    setOpen(false);
    onRefresh();
    onResult(`${job.clientName} is done. The invoice is open.`);
    onJobDone(job.id);
  }

  if (!open) {
    return (
      <button
        className="primary wide"
        type="button"
        onClick={() => {
          setOpen(true);
          setAmount(String(Math.round(job.totalCents / 100)));
          setDepositApplies(Boolean(job.depositOn));
        }}
      >
        Finish visit
      </button>
    );
  }

  return (
    <form className="visit-finish" onSubmit={finish}>
      <label className="run-spent">
        Final amount
        <input inputMode="decimal" aria-label="Final amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <label className="run-check">
        <input type="checkbox" checked={depositApplies} onChange={(event) => setDepositApplies(event.target.checked)} />
        The deposit applies
      </label>
      <button className="primary wide" type="submit">
        Finish visit
      </button>
    </form>
  );
}

function clockLabel(value: string | null): string {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return "";
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  const shown = hour % 12 === 0 ? 12 : hour % 12;
  return `${shown}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}