"use client";

import { useEffect, useMemo, useState } from "react";
import { RANGE_LABEL, draftRange, editedRange, proposeTie, rangeBasis, rangeLine, type DraftRange, type Request } from "../lib/capture";
import { EMPTY } from "../lib/empty";
import type { Person } from "../lib/clients";
import { shrinkPhoto } from "../lib/frames";
import { findSource, mergeNote, readNote, type NoteFill } from "../lib/note";
import { SPACES, type PacedJob, type Settings, type SpaceId } from "../lib/pricing";
import { readSight, samplePixels, type SightSample } from "../lib/sight";

const KEPT_EDGE = 640;
const ROOM_CHOICES: SpaceId[] = ["pantry", "closet", "kids-closet", "playroom", "kitchen", "garage", "mudroom", "office", "laundry", "linen"];

type TieJob = PacedJob & { id: string; clientId?: string; clientName: string; status: string };

export type CaptureSave = Omit<Request, "id" | "at" | "status" | "imageIds"> & {
  photos: string[];
  newPerson?: { name: string; phone: string; town: string } | null;
};

export function CaptureScreen({
  people,
  jobs,
  settings,
  modelOn,
  presetClientId,
  onSave,
  onBack,
  onHome,
}: {
  people: Person[];
  jobs: TieJob[];
  settings: Settings;
  modelOn: boolean;
  presetClientId: string | null;
  onSave: (capture: CaptureSave) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const [shots, setShots] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [goals, setGoals] = useState("");
  const [users, setUsers] = useState("");
  const [budget, setBudget] = useState("");
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const [fill, setFill] = useState<NoteFill | null>(null);
  const [tapped, setTapped] = useState<SpaceId | null>(null);
  const [confirmed, setConfirmed] = useState<string | null>(presetClientId);
  const [picking, setPicking] = useState(false);
  const [rangeOk, setRangeOk] = useState(false);
  const [lowDollars, setLowDollars] = useState("");
  const [highDollars, setHighDollars] = useState("");
  const [makingNew, setMakingNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newTown, setNewTown] = useState("");

  const tie = useMemo(() => proposeTie(note, people, jobs, presetClientId), [note, people, jobs, presetClientId]);
  const proposed = people.find((person) => person.id === tie.proposedClientId) ?? null;
  const who = people.find((person) => person.id === confirmed) ?? null;
  const scope = useMemo<NoteFill | null>(() => {
    if (!fill) return null;
    if (!tapped) return fill;
    return { ...fill, service: fill.service === "tune-up" ? "tune-up" : "reset", spaceIds: [tapped] };
  }, [fill, tapped]);
  const draft = useMemo(() => (scope ? draftRange(scope, settings, (who ?? proposed)?.town ?? "", jobs) : null), [scope, settings, who, proposed, jobs]);
  const range = draft && !("error" in draft) ? draft : null;

  useEffect(() => {
    setRangeOk(false);
    setLowDollars(range ? dollars(range.lowCents) : "");
    setHighDollars(range ? dollars(range.highCents) : "");
  }, [range?.lowCents, range?.highCents, range?.room, tapped]);

  useEffect(() => {
    if (shots.length === 0 && note.trim() === "") {
      setFill(null);
      return;
    }
    let live = true;
    const timer = setTimeout(
      () => {
        setReading(true);
        void readThem(shots, note, settings.serviceTowns, modelOn)
          .then((next) => {
            if (live) setFill(next);
          })
          .finally(() => {
            if (live) setReading(false);
          });
      },
      shots.length > 0 ? 0 : 700,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [shots, note, settings.serviceTowns, modelOn]);

  async function addPhotos(list: FileList | null) {
    if (!list || list.length === 0) return;
    setProblem("");
    try {
      const next: string[] = [];
      for (const file of Array.from(list)) {
        if (shots.length + next.length >= 4) break;
        next.push(await shrinkPhoto(file, KEPT_EDGE));
      }
      setTapped(null);
      setShots((current) => [...current, ...next].slice(0, 4));
      if (list.length + shots.length > 4) setProblem("Four photos are enough. I kept the first four.");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That photo didn't load.");
    }
  }

  function save() {
    const answers = [
      note.trim(),
      goals.trim() && `What drives them crazy: ${goals.trim()}`,
      users.trim() && `Who uses it: ${users.trim()}`,
      budget.trim() && `Product budget: ${budget.trim()}`,
    ].filter((line): line is string => Boolean(line));
    if (shots.length === 0 && answers.length === 0) {
      setProblem("Add their photos, or what they told you.");
      return;
    }
    if (who && !range) {
      setProblem("Tap the room first, so the range has a room.");
      return;
    }
    const priced = range ? pricedDraft(range, lowDollars, highDollars) : null;
    if (priced && "error" in priced) {
      setProblem(priced.error);
      return;
    }
    if (who && priced && !rangeOk) {
      setProblem("Tap Looks right before you save.");
      return;
    }
    const source = findSource(note);
    const fresh =
      !who && makingNew
        ? {
            name: newName.trim(),
            phone: newPhone.trim(),
            town: newTown.trim(),
          }
        : null;
    if (fresh) {
      if (fresh.name === "") {
        setProblem("Add their name.");
        return;
      }
      if (fresh.phone.replace(/\D/g, "").length < 10) {
        setProblem("Enter a real phone number.");
        return;
      }
      if (fresh.town === "") {
        setProblem("Add a town.");
        return;
      }
    }
    onSave({
      kind: shots.length > 0 ? "photo" : "note",
      body: answers.join("\n"),
      understood: fill?.understood ?? "",
      clientId: who?.id ?? null,
      jobId: who && tie.proposedClientId === who.id ? tie.proposedJobId : null,
      proposedClientId: tie.proposedClientId,
      proposedJobId: tie.proposedJobId,
      confidence: who && who.id === presetClientId ? "matched" : tie.confidence,
      fill: scope,
      draft: priced && !("error" in priced) ? priced : null,
      rangeSignedAt: who && range ? new Date().toISOString() : null,
      source: source || "text",
      photos: shots,
      newPerson: fresh,
    });
  }

  return (
    <section className="today capture">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>{who ? `${who.name.split(" ")[0]}'s photos` : "Their photos"}</h2>

      <div className="row-actions">
        <label className={`${shots.length === 0 ? "primary" : "secondary"} file-btn`}>
          {shots.length > 0 ? "Add another" : "Pick their photos"}
          <input
            type="file"
            accept="image/*"
            multiple
            aria-label="Pick their photos"
            onChange={(event) => {
              void addPhotos(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      {shots.length > 0 ? (
        <div className="capture-shots">
          {shots.map((shot, index) => (
            <span className="capture-shot" key={index}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shot} alt={`Their photo ${index + 1}`} />
              <button
                className="text-btn"
                type="button"
                onClick={() => setShots((current) => current.filter((_, at) => at !== index))}
                aria-label={`Remove photo ${index + 1}`}
              >
                Remove
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <label className="capture-note">
        What they wrote
        <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2}  />
      </label>
      <label className="capture-note">
        What drives them crazy here
        <input value={goals} onChange={(event) => setGoals(event.target.value)}  />
      </label>
      <label className="capture-note">
        Who uses this space
        <input value={users} onChange={(event) => setUsers(event.target.value)}  />
      </label>
      <label className="capture-note">
        Product budget, $0 is fine
        <input value={budget} onChange={(event) => setBudget(event.target.value)} inputMode="decimal"  />
      </label>
      {problem ? <p className="warn">{problem}</p> : null}
      {reading ? <p className="empty">Reading their photos.</p> : null}

      {fill && !reading ? (
        <article className="draft-card">
          <p className="step-label">What I heard</p>
          <p className="note-line">{fill.understood}</p>
          {range ? (
            <>
              <p className="step-label">{RANGE_LABEL}</p>
              <p className="draft-range">About {rangeLine(range)}</p>
              <p className="note-line">{rangeBasis(range)}</p>
              <label>
                Low end, $
                <input
                  className="paper-field"
                  inputMode="decimal"
                  value={lowDollars}
                  aria-label="Low end in dollars"
                  onChange={(event) => {
                    setLowDollars(event.target.value);
                    setRangeOk(false);
                  }}
                />
              </label>
              <label>
                High end, $
                <input
                  className="paper-field"
                  inputMode="decimal"
                  value={highDollars}
                  aria-label="High end in dollars"
                  onChange={(event) => {
                    setHighDollars(event.target.value);
                    setRangeOk(false);
                  }}
                />
              </label>
              {who ? (
                <button className={rangeOk ? "secondary" : "primary"} type="button" aria-pressed={rangeOk} onClick={() => setRangeOk(true)}>
                  {rangeOk ? "Looks right" : "Looks right?"}
                </button>
              ) : (
                <p className="note-line">Pick who sent these before the range can go out.</p>
              )}
            </>
          ) : (
            <>
              <p className="step-label">Tap the room</p>
              <div className="space-picks" role="group" aria-label="Which room">
                {ROOM_CHOICES.map((id) => (
                  <button key={id} type="button" aria-pressed={tapped === id} onClick={() => setTapped(id)}>
                    {id === "kitchen" ? "Kitchen" : SPACES.find((space) => space.id === id)?.name ?? id}
                  </button>
                ))}
              </div>
            </>
          )}
        </article>
      ) : null}

      <p className="step-label">Who sent these</p>
      {who ? (
        <div className="text-row">
          <p className="say">{who.name}</p>
          <button className="text-btn" type="button" onClick={() => { setConfirmed(null); setPicking(true); }}>
            Not them
          </button>
        </div>
      ) : (
        <div className="capture-who">
          {proposed && !picking ? (
            <div className="text-row">
              <button className="secondary" type="button" onClick={() => setConfirmed(proposed.id)}>
                {proposed.name}
              </button>
              <span className="empty">{tie.confidence === "matched" ? "Matched from the book" : "Guess"}</span>
              <button className="text-btn" type="button" onClick={() => setPicking(true)}>
                Not them
              </button>
            </div>
          ) : makingNew ? (
            <div className="capture-new">
              <label>
                Name
                <input value={newName} onChange={(event) => setNewName(event.target.value)} autoComplete="name" />
              </label>
              <label>
                Phone
                <input value={newPhone} onChange={(event) => setNewPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
              </label>
              <label>
                Town
                <input value={newTown} onChange={(event) => setNewTown(event.target.value)} />
              </label>
              <button
                className="text-btn"
                type="button"
                onClick={() => {
                  setMakingNew(false);
                  setNewName("");
                  setNewPhone("");
                  setNewTown("");
                }}
              >
                Pick someone on file
              </button>
            </div>
          ) : (
            <>
              <label>
                <span className="sr">Pick the client</span>
                <select value="" onChange={(event) => event.target.value && setConfirmed(event.target.value)} aria-label="Pick the client">
                  <option value="">Pick the client</option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  setPicking(false);
                  setMakingNew(true);
                  setConfirmed(null);
                }}
              >
                Someone new
              </button>
            </>
          )}
          <p className="empty">{EMPTY.capture}</p>
        </div>
      )}

      <button className={`${shots.length === 0 ? "secondary" : "primary"} today-new`} type="button" onClick={save} disabled={reading}>
        {who ? `Save to ${who.name.split(" ")[0]}` : makingNew ? "Save new person" : "Save for later"}
      </button>
    </section>
  );
}

/** The draft range wherever it shows: Home and the client's page. It never reads as a price. */
export function DraftCard({
  name,
  line,
  range,
  signed,
  people,
  onStart,
  onSign,
  onText,
  onTie,
  onDrop,
}: {
  name: string;
  line: string;
  range: string;
  signed: boolean;
  people: { id: string; name: string }[] | null;
  onStart: () => void;
  onSign: () => void;
  onText: () => void;
  onTie: (clientId: string) => void;
  onDrop: () => void;
}) {
  return (
    <article className="draft-card">
      <p className="step-label">{RANGE_LABEL}</p>
      <p className="say">
        <strong>{name}</strong>
      </p>
      {range ? <p className="draft-range">{range}</p> : null}
      <p className="note-line">{line}</p>
      <div className="text-row">
        {people ? (
          <label>
            <span className="sr">Who sent these?</span>
            <select value="" onChange={(event) => event.target.value && onTie(event.target.value)} aria-label="Who sent these?">
              <option value="">Who sent these?</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        ) : range ? (
          <>
            <button className="secondary" type="button" onClick={onStart}>
              Start the estimate
            </button>
            {signed ? (
              <button className="text-btn" type="button" onClick={onText}>
                Text the range
              </button>
            ) : (
              <button className="primary" type="button" onClick={onSign}>
                Looks right
              </button>
            )}
          </>
        ) : null}
        <button className="text-btn" type="button" onClick={onDrop}>
          Dismiss
        </button>
      </div>
    </article>
  );
}

async function readThem(shots: string[], note: string, towns: string[], _modelOn: boolean): Promise<NoteFill> {
  const words = readNote(note, towns);
  if (shots.length === 0) return words;
  // Photos are priced on this phone. They are not sent to a model.
  const seen = readSight(await sampleShots(shots), false);
  const understood = seen.understood.replace(/ The price uses your rates\.$/, "");
  const sight: NoteFill = seen.spaceId
    ? { service: "reset", spaceIds: [seen.spaceId], condition: seen.condition, understood }
    : { condition: seen.condition, understood };
  return withoutPerson(mergeNote(sight, words));
}

/** Who sent it comes from her tap, not from a read. */
function withoutPerson(fill: NoteFill): NoteFill {
  const next = { ...fill };
  delete next.clientName;
  delete next.phone;
  delete next.email;
  return next;
}

function dollars(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

function dollarsToCents(value: string): number | null {
  const trimmed = value.trim().replace(/[$,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const cents = Math.round(Number(trimmed) * 100);
  if (!Number.isInteger(cents) || cents < 0 || cents > 10_000_000) return null;
  return cents;
}

function pricedDraft(draft: DraftRange, low: string, high: string): DraftRange | { error: string } {
  const lowCents = dollarsToCents(low);
  const highCents = dollarsToCents(high);
  if (lowCents === null || highCents === null) return { error: "Use a dollar amount." };
  return editedRange(draft, lowCents, highCents);
}

async function sampleShots(urls: string[]): Promise<SightSample[]> {
  const samples: SightSample[] = [];
  for (const url of urls) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = Math.min(96, image.naturalWidth);
    const height = Math.max(1, Math.round((image.naturalHeight / Math.max(image.naturalWidth, 1)) * width));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.drawImage(image, 0, 0, width, height);
    samples.push(samplePixels(context.getImageData(0, 0, width, height).data, width, height));
  }
  return samples;
}
