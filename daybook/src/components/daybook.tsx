"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { openBook } from "../lib/book";
import { icsForQuote, mailtoQuote, smsQuote, type Handoff } from "../lib/handoff";
import { isNativeApp } from "../lib/native";
import { applyMaterialAdjust, readNote, type NoteFill } from "../lib/note";
import {
  CONDITIONS,
  DEFAULT_SETTINGS,
  MATERIALS,
  SERVICES,
  SPACES,
  defaultSpaces,
  formatDays,
  formatMoney,
  priceQuote,
  suggestMaterials,
  type ConditionId,
  type MaterialLine,
  type QuoteInput,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "../lib/pricing";
import { JOB_STATUSES } from "../lib/records";

type Tab = "quote" | "jobs" | "rates";

type Job = {
  id: string;
  clientName: string;
  phone: string;
  email: string;
  town: string;
  serviceName: string;
  status: string;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  spoken: string[];
  lines: { label: string; detail: string }[];
  calendarNote: string | null;
  scheduledOn: string | null;
  notes: string;
};

type Draft = {
  clientName: string;
  phone: string;
  email: string;
  town: string;
  scheduledOn: string;
  notes: string;
  service: ServiceId;
  spaceIds: SpaceId[];
  rooms: number;
  condition: ConditionId;
  materials: MaterialLine[];
  ownedCreditCents: number;
};

const starter: Draft = {
  clientName: "",
  phone: "",
  email: "",
  town: "",
  scheduledOn: "",
  notes: "",
  service: "reset",
  spaceIds: defaultSpaces("reset"),
  rooms: 6,
  condition: "typical",
  materials: suggestMaterials({ service: "reset", spaceIds: ["pantry"], rooms: 6 }, DEFAULT_SETTINGS),
  ownedCreditCents: 0,
};

export function Daybook() {
  const [tab, setTab] = useState<Tab>("quote");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [draft, setDraft] = useState<Draft>(starter);
  const [banner, setBanner] = useState("");
  const [nativeApp, setNativeApp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [materialsCustom, setMaterialsCustom] = useState(false);
  const holdSuggestion = useRef(false);
  const spaceKey = `${draft.service}|${draft.spaceIds.join(",")}|${draft.rooms}`;

  useEffect(() => {
    const shelf = openBook().load();
    setSettings(shelf.settings);
    setJobs(shelf.jobs);
    setNativeApp(isNativeApp());
  }, []);

  const rates = settings ?? { ...DEFAULT_SETTINGS, materialCosts: { ...DEFAULT_SETTINGS.materialCosts } };
  const input = useMemo(() => toInput(draft), [draft]);
  const priced = useMemo(() => priceQuote(input, rates), [input, rates]);
  const suggestion = useMemo(
    () => suggestMaterials({ service: draft.service, spaceIds: draft.spaceIds, rooms: draft.rooms }, rates),
    [draft.service, draft.spaceIds, draft.rooms, rates],
  );

  useEffect(() => {
    if (holdSuggestion.current) {
      holdSuggestion.current = false;
      return;
    }
    setMaterialsCustom(false);
    setDraft((current) => ({ ...current, materials: suggestion }));
    // A new service or a new set of rooms gets a new list. A note can hold the list it just set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceKey]);

  useEffect(() => {
    if (materialsCustom) return;
    setDraft((current) => {
      if (JSON.stringify(current.materials) === JSON.stringify(suggestion)) return current;
      return { ...current, materials: suggestion };
    });
  }, [materialsCustom, suggestion]);

  async function saveQuote() {
    if (!priced.ok) return;
    setSaving(true);
    setBanner("");
    try {
      const saved = openBook().saveJob({
        clientName: draft.clientName,
        phone: draft.phone,
        email: draft.email,
        notes: draft.notes,
        scheduledOn: draft.scheduledOn,
        input,
      });
      if ("error" in saved) throw new Error(saved.error);
      setJobs((current) => [saved.job, ...current.filter((job) => job.id !== saved.job.id)]);
      setTab("jobs");
      setBanner(`Saved ${saved.job.clientName} at ${formatMoney(saved.job.laborCents)} for the job.`);
    } catch (error) {
      setBanner(error instanceof Error ? error.message : "The quote didn't save.");
    } finally {
      setSaving(false);
    }
  }

  function applyNote(fill: NoteFill) {
    setDraft((current) => {
      const next = { ...current };
      if (fill.clientName) next.clientName = fill.clientName;
      if (fill.town) next.town = fill.town;
      if (fill.phone) next.phone = fill.phone;
      if (fill.email) next.email = fill.email;
      if (fill.scheduledOn) next.scheduledOn = fill.scheduledOn;
      if (fill.condition) next.condition = fill.condition;
      if (fill.rooms) next.rooms = fill.rooms;
      if (fill.service) next.service = fill.service;
      if (fill.spaceIds && fill.spaceIds.length > 0) next.spaceIds = fill.spaceIds;
      else if (fill.service) next.spaceIds = defaultSpaces(fill.service);
      const keyChanged =
        next.service !== current.service ||
        next.spaceIds.join(",") !== current.spaceIds.join(",") ||
        next.rooms !== current.rooms;
      if (keyChanged) holdSuggestion.current = true;
      if (fill.skipMaterials || fill.materialQty || keyChanged) {
        next.materials = applyMaterialAdjust(
          suggestMaterials({ service: next.service, spaceIds: next.spaceIds, rooms: next.rooms }, rates),
          { skip: fill.skipMaterials, qty: fill.materialQty },
          rates,
        );
      }
      if (typeof fill.ownedCreditCents === "number") next.ownedCreditCents = fill.ownedCreditCents;
      return next;
    });
    setMaterialsCustom(Boolean(fill.skipMaterials || fill.materialQty));
  }

  return (
    <main className="app">
      <header className="top">
        <div>
          <h1 className="brand">
            <span className="neatly">neatly</span>
            <span className="nash">nash</span>
          </h1>
          <p className="brand-mark">Daybook</p>
          <p className="lede">A flat price for the work, materials kept separate, and every job in one book.</p>
          <p className="install-hint">
            {nativeApp ? "Daybook is on this phone. The book stays here." : "Add Daybook to your home screen to open it like an app."}
          </p>
        </div>
        <nav className="tabs" aria-label="Sections">
          {(
            [
              ["quote", "Quote"],
              ["jobs", "Jobs"],
              ["rates", "Rates"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
              {id === "jobs" ? ` ${jobs.length}` : ""}
            </button>
          ))}
        </nav>
      </header>

      {banner ? <p className="banner">{banner}</p> : null}

      {tab === "quote" ? (
        <QuotePanel
          draft={draft}
          setDraft={setDraft}
          towns={rates.serviceTowns}
          priced={priced}
          saving={saving}
          suggestion={suggestion}
          onSave={() => void saveQuote()}
          materialCosts={rates.materialCosts}
          onEditMaterials={() => setMaterialsCustom(true)}
          onUseSuggestion={() => {
            setMaterialsCustom(false);
            setDraft((current) => ({ ...current, materials: suggestion }));
          }}
          onApplyNote={applyNote}
        />
      ) : null}
      {tab === "jobs" ? <JobsPanel jobs={jobs} setJobs={setJobs} /> : null}
      {tab === "rates" && settings ? <RatesPanel settings={settings} setSettings={setSettings} /> : null}
      {tab === "rates" && !settings ? <p className="empty">Loading rates…</p> : null}
      <nav className="tabbar" aria-label="Sections">
        {(
          [
            ["quote", "Quote"],
            ["jobs", "Jobs"],
            ["rates", "Rates"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
            {id === "jobs" ? ` ${jobs.length}` : ""}
          </button>
        ))}
      </nav>
    </main>
  );
}

function QuotePanel({
  draft,
  setDraft,
  towns,
  priced,
  saving,
  suggestion,
  materialCosts,
  onSave,
  onEditMaterials,
  onUseSuggestion,
  onApplyNote,
}: {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  towns: string[];
  priced: ReturnType<typeof priceQuote>;
  saving: boolean;
  suggestion: MaterialLine[];
  materialCosts: Record<string, number>;
  onSave: () => void;
  onEditMaterials: () => void;
  onUseSuggestion: () => void;
  onApplyNote: (fill: NoteFill) => void;
}) {
  const roomsOnly = draft.service === "whole-home" || draft.service === "move-in";
  const fixedVisit = draft.service === "dorm";
  const canSave = priced.ok && draft.clientName.trim() !== "" && !saving;
  const labor = priced.ok ? priced.quote.laborCents : 0;
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [understood, setUnderstood] = useState("");
  const [noteSource, setNoteSource] = useState<"note" | "model" | "">("");
  const [modelReady, setModelReady] = useState(false);

  function setService(service: ServiceId) {
    setDraft((current) => ({ ...current, service, spaceIds: defaultSpaces(service) }));
  }

  function toggleSpace(id: SpaceId) {
    setDraft((current) => {
      const has = current.spaceIds.includes(id);
      const spaceIds =
        current.service === "reset"
          ? [id]
          : has
            ? current.spaceIds.filter((space) => space !== id)
            : [...current.spaceIds, id];
      return { ...current, spaceIds };
    });
  }

  useEffect(() => {
    if (isNativeApp()) return;
    void getJson<{ model: boolean }>("/api/read")
      .then((body) => setModelReady(body.model))
      .catch(() => setModelReady(false));
  }, []);

  async function addPhotos(list: FileList | null) {
    if (!list || list.length === 0) return;
    const next: string[] = [];
    for (const file of Array.from(list)) {
      if (photos.length + next.length >= 4) break;
      next.push(await shrinkPhoto(file));
    }
    setPhotos((current) => [...current, ...next].slice(0, 4));
  }

  async function copyQuote() {
    if (!priced.ok) return;
    await navigator.clipboard.writeText(priced.quote.spoken.join("\n"));
  }

  async function readTheNote() {
    const trimmed = note.trim();
    if (trimmed === "" && photos.length === 0) {
      setUnderstood("Add a photo or paste a note first.");
      setNoteSource("");
      return;
    }
    if (isNativeApp() || (photos.length > 0 && !modelReady)) {
      if (photos.length > 0 && trimmed === "") {
        setUnderstood(
          isNativeApp()
            ? "This phone prices from what you type. The photo stays here."
            : "A photo needs the model connected. A written note can still be priced on this phone.",
        );
        setNoteSource("");
        return;
      }
      if (photos.length > 0 && !modelReady) {
        const fill = readNote(trimmed, towns);
        onApplyNote(fill);
        setUnderstood(`${fill.understood} The photo stays on this phone.`);
        setNoteSource("note");
        return;
      }
      if (isNativeApp()) {
        const fill = readNote(trimmed, towns);
        onApplyNote(fill);
        setUnderstood(fill.understood);
        setNoteSource("note");
        return;
      }
    }
    setReading(true);
    try {
      let fill: NoteFill;
      let source: "note" | "model" = "note";
      try {
        const result = await sendJson<{ fill: NoteFill; source: "note" | "model" }>("/api/read", {
          note: trimmed,
          photos,
        });
        fill = result.fill;
        source = result.source;
      } catch (error) {
        if (!(error instanceof TypeError) || photos.length > 0) throw error;
        fill = readNote(trimmed, towns);
      }
      onApplyNote(fill);
      setUnderstood(fill.understood);
      setNoteSource(source);
    } catch (error) {
      setUnderstood(error instanceof Error ? error.message : "That didn't read.");
      setNoteSource("");
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="quote-layout">
      <form
        className="panel form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) onSave();
        }}
      >
        <section className="section">
          <h2>From a photo or a note</h2>
          <p className="empty">
            {modelReady
              ? "Take a photo of the space, or paste what you saw. The model reads it, then the same price rules run."
              : "Paste what you saw and this phone prices it. A photo is read only when the model is connected."}
          </p>
          <div className="row-actions">
            <label className="secondary file-btn">
              Take a photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(event) => {
                  void addPhotos(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>
            <label className="secondary file-btn">
              Choose a photo
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  void addPhotos(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
          {photos.length > 0 ? (
            <div className="shots">
              {photos.map((photo, index) => (
                <figure key={photo.slice(-24) + index}>
                  <img src={photo} alt={`Space photo ${index + 1}`} />
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Remove photo ${index + 1}`}
                    onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}
                  >
                    ×
                  </button>
                </figure>
              ))}
            </div>
          ) : null}
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Sarah in Franklin. Pantry is packed. She already owns about $20 of bins."
            aria-label="Walkthrough note"
          />
          <div className="row-actions">
            <button className="secondary" type="button" disabled={reading} onClick={() => void readTheNote()}>
              {reading ? "Reading…" : photos.length > 0 ? "Read the photo" : "Read the note"}
            </button>
          </div>
          {understood ? <p className="note">{understood}</p> : null}
          {noteSource === "model" ? <p className="empty">Read by the model. The price still uses your rates.</p> : null}
          {noteSource === "note" ? <p className="empty">Read from the note. Nothing was sent out.</p> : null}
        </section>

        <section className="section">
          <h2>Who</h2>
          <div className="grid two">
            <label>
              Client
              <input
                value={draft.clientName}
                onChange={(event) => setDraft({ ...draft, clientName: event.target.value })}
                placeholder="First and last"
                autoComplete="name"
              />
            </label>
            <label>
              Town
              <input
                value={draft.town}
                list="towns"
                onChange={(event) => setDraft({ ...draft, town: event.target.value })}
                placeholder="Mount Juliet"
              />
              <datalist id="towns">
                {towns.map((town) => (
                  <option key={town} value={town} />
                ))}
              </datalist>
            </label>
            <label>
              Phone
              <input
                value={draft.phone}
                onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                autoComplete="tel"
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={draft.email}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                autoComplete="email"
              />
            </label>
          </div>
        </section>

        <section className="section">
          <h2>Service</h2>
          <div className="chips">
            {SERVICES.map((service) => (
              <button
                key={service.id}
                type="button"
                aria-pressed={draft.service === service.id}
                onClick={() => setService(service.id)}
              >
                {service.name}
              </button>
            ))}
          </div>
        </section>

        {roomsOnly ? (
          <section className="section">
            <h2>Rooms</h2>
            <div className="stepper">
              <button type="button" onClick={() => setDraft({ ...draft, rooms: Math.max(1, draft.rooms - 1) })} aria-label="Fewer rooms">
                −
              </button>
              <strong>{draft.rooms}</strong>
              <button type="button" onClick={() => setDraft({ ...draft, rooms: Math.min(20, draft.rooms + 1) })} aria-label="More rooms">
                +
              </button>
              <span>at three quarters of a labor day each</span>
            </div>
          </section>
        ) : null}

        {fixedVisit ? (
          <section className="section">
            <h2>Included</h2>
            <p>Closet, desk, and storage. Condition can push it to a day and a half, and no further.</p>
          </section>
        ) : null}

        {!roomsOnly && !fixedVisit ? (
          <section className="section">
            <h2>{draft.service === "tune-up" ? "Which space" : "Spaces"}</h2>
            <div className="space-list">
              {SPACES.map((space) => (
                <label key={space.id}>
                  <input
                    type={draft.service === "reset" || draft.service === "tune-up" ? "radio" : "checkbox"}
                    name="space"
                    checked={draft.spaceIds.includes(space.id)}
                    onChange={() => toggleSpace(space.id)}
                  />
                  <span>
                    {space.name}
                    {draft.service === "tune-up" ? "" : ` · ${formatDays(space.days)}`}
                  </span>
                </label>
              ))}
            </div>
          </section>
        ) : null}

        <section className="section">
          <h2>How full it is</h2>
          <div className="condition">
            {CONDITIONS.map((condition) => (
              <label key={condition.id}>
                <input
                  type="radio"
                  name="condition"
                  checked={draft.condition === condition.id}
                  onChange={() => setDraft({ ...draft, condition: condition.id })}
                />
                <strong>{condition.name}</strong>
                <small>{condition.detail}</small>
              </label>
            ))}
          </div>
        </section>

        <section className="section">
          <h2>Materials</h2>
          <p className="empty">Filled from the spaces. Counts are a starting list, and the costs are what you pay.</p>
          <div className="materials">
            {draft.materials.map((line, index) => {
              const catalog = MATERIALS.find((item) => item.id === line.id);
              return (
                <div className="material" key={`${line.id}-${index}`}>
                  <div>
                    <strong>{line.label}</strong>
                    <span className="unit">{catalog ? catalog.unit : "each"}</span>
                  </div>
                  <div className="stepper">
                    <button
                      type="button"
                      aria-label={`Fewer ${line.label}`}
                      onClick={() => changeMaterialQty(setDraft, onEditMaterials, index, line.qty - 1)}
                    >
                      −
                    </button>
                    <strong>{line.qty}</strong>
                    <button
                      type="button"
                      aria-label={`More ${line.label}`}
                      onClick={() => changeMaterialQty(setDraft, onEditMaterials, index, line.qty + 1)}
                    >
                      +
                    </button>
                  </div>
                  <input
                    aria-label={`${line.label} unit cost in dollars`}
                    inputMode="decimal"
                    value={line.unitCostCents / 100}
                    onChange={(event) => {
                      onEditMaterials();
                      updateMaterial(setDraft, index, {
                        unitCostCents: Math.max(0, Math.round(Number(event.target.value || 0) * 100)),
                      });
                    }}
                  />
                  <span>{formatMoney(line.qty * line.unitCostCents)}</span>
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Remove ${line.label}`}
                    onClick={() => {
                      onEditMaterials();
                      setDraft((current) => ({
                        ...current,
                        materials: current.materials.filter((_, i) => i !== index),
                      }));
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          <div className="chips">
            {MATERIALS.filter((item) => !draft.materials.some((line) => line.id === item.id)).map((item) => (
              <button
                key={item.id}
                type="button"
                className="preset"
                onClick={() => {
                  onEditMaterials();
                  setDraft((current) => ({
                    ...current,
                    materials: [
                      ...current.materials,
                      { id: item.id, label: item.name, qty: 1, unitCostCents: materialCosts[item.id] ?? item.defaultCents },
                    ],
                  }));
                }}
              >
                Add {item.name.toLowerCase()}
              </button>
            ))}
            <button type="button" className="preset" onClick={onUseSuggestion}>
              Fill from the spaces
            </button>
          </div>
          <label style={{ marginTop: 8 }}>
            Credit for what they already own
            <input
              inputMode="decimal"
              value={draft.ownedCreditCents / 100}
              onChange={(event) => {
                onEditMaterials();
                setDraft({ ...draft, ownedCreditCents: Math.max(0, Math.round(Number(event.target.value || 0) * 100)) });
              }}
            />
          </label>
        </section>

        <section className="section">
          <h2>For the book</h2>
          <div className="grid two">
            <label>
              Date
              <input
                type="date"
                value={draft.scheduledOn}
                onChange={(event) => setDraft({ ...draft, scheduledOn: event.target.value })}
              />
            </label>
            <label>
              Notes
              <input
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                placeholder="School hours, where to start"
              />
            </label>
          </div>
        </section>
      </form>

      <aside className="panel result" aria-live="polite">
        <h2>The job</h2>
        {priced.ok ? (
          <>
            <p className="price">{formatMoney(priced.quote.laborCents)}</p>
            <p className="price-caption">{formatDays(priced.quote.laborDays)}</p>
            <div className="money-rows">
              <div>
                <span>Materials</span>
                <span>{formatMoney(priced.quote.materialsCents)}</span>
              </div>
              <div>
                <span>Travel</span>
                <span>{formatMoney(priced.quote.travelCents)}</span>
              </div>
              <div className="total">
                <span>Client pays</span>
                <span>{formatMoney(priced.quote.totalCents)}</span>
              </div>
            </div>
            <ol className="spoken">
              {priced.quote.spoken.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            {priced.quote.calendarNote ? <p className="note">{priced.quote.calendarNote}</p> : null}
            {priced.quote.warnings.map((warning) => (
              <p className="warn" key={warning}>
                {warning}
              </p>
            ))}
            <ul className="lines">
              {priced.quote.lines.map((line) => (
                <li key={`${line.label}-${line.detail}`}>
                  <strong>{line.label}</strong>
                  {line.detail ? ` — ${line.detail}` : ""}
                </li>
              ))}
            </ul>
            <div className="row-actions">
              <button className="primary" type="button" disabled={!canSave} onClick={onSave}>
                {saving ? "Saving…" : "Save to the book"}
              </button>
              <button className="secondary" type="button" onClick={() => void copyQuote()}>
                Copy what to say
              </button>
            </div>
            <ToolLinks
              handoff={{
                clientName: draft.clientName.trim(),
                email: draft.email,
                phone: draft.phone,
                town: draft.town,
                serviceName: SERVICES.find((service) => service.id === draft.service)?.name ?? "The job",
                scheduledOn: draft.scheduledOn,
                spoken: priced.quote.spoken,
                totalCents: priced.quote.totalCents,
              }}
            />
          </>
        ) : (
          <p className="warn">{priced.error}</p>
        )}
      </aside>

      <div className="savebar">
        <div>
          <div>The job</div>
          <strong>{priced.ok ? formatMoney(labor) : "—"}</strong>
        </div>
        <button className="primary" type="button" disabled={!canSave} onClick={onSave}>
          Save
        </button>
      </div>
    </div>
  );
}

function JobsPanel({ jobs, setJobs }: { jobs: Job[]; setJobs: Dispatch<SetStateAction<Job[]>> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const newest = jobs[0]?.id ?? null;

  useEffect(() => {
    if (newest) setOpen(newest);
  }, [newest]);

  async function patch(id: string, body: Record<string, unknown>) {
    setMessage("");
    try {
      const saved = openBook().updateJob(id, body);
      if (!saved) throw new Error("That job isn't in the book.");
      if ("error" in saved) throw new Error(saved.error);
      setJobs((current) => current.map((job) => (job.id === id ? saved.job : job)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That change didn't save.");
    }
  }

  async function remove(job: Job) {
    if (!window.confirm(`Remove ${job.clientName} from the book? The price stays gone.`)) return;
    if (!openBook().deleteJob(job.id)) {
      setMessage("That job didn't delete.");
      return;
    }
    setJobs((current) => current.filter((item) => item.id !== job.id));
  }

  return (
    <section className="panel jobs">
      <h2>The book</h2>
      <div className="pipeline">
        {JOB_STATUSES.map((status) => (
          <span key={status.id}>
            {status.name} {jobs.filter((job) => job.status === status.id).length}
          </span>
        ))}
      </div>
      {message ? <p className="warn">{message}</p> : null}
      {jobs.length === 0 ? <p className="empty">No jobs yet. A quote you save lands here, with the price frozen.</p> : null}
      {jobs.map((job) => {
        const expanded = open === job.id;
        return (
          <article className="job" key={job.id}>
            <button className="job-open" type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : job.id)}>
              <span>
                <h3>{job.clientName}</h3>
                <p>
                  {job.serviceName}
                  {job.town ? ` · ${job.town}` : ""}
                  {job.scheduledOn ? ` · ${job.scheduledOn}` : ""}
                </p>
              </span>
              <strong>{formatMoney(job.laborCents)}</strong>
            </button>
            {expanded ? (
              <div>
                <p>
                  Materials {formatMoney(job.materialsCents)} · Travel {formatMoney(job.travelCents)} · Client pays{" "}
                  {formatMoney(job.totalCents)}
                </p>
                <div className="grid two" style={{ marginTop: 12 }}>
                  <label>
                    Status
                    <select value={job.status} onChange={(event) => void patch(job.id, { status: event.target.value })}>
                      {JOB_STATUSES.map((status) => (
                        <option key={status.id} value={status.id}>
                          {status.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Date
                    <input
                      type="date"
                      defaultValue={job.scheduledOn ?? ""}
                      onChange={(event) => void patch(job.id, { scheduledOn: event.target.value })}
                    />
                  </label>
                </div>
                <label style={{ marginTop: 12 }}>
                  Notes
                  <textarea
                    defaultValue={job.notes}
                    onBlur={(event) => {
                      if (event.target.value !== job.notes) void patch(job.id, { notes: event.target.value });
                    }}
                  />
                </label>
                {job.spoken.length > 0 ? (
                  <ol className="spoken">
                    {job.spoken.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                ) : null}
                {job.calendarNote ? <p className="note">{job.calendarNote}</p> : null}
                <div className="row-actions">
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(job.spoken.join("\n"))}
                  >
                    Copy what to say
                  </button>
                  <button className="secondary" type="button" onClick={() => void remove(job)}>
                    Remove
                  </button>
                </div>
                <ToolLinks
                  handoff={{
                    clientName: job.clientName,
                    email: job.email,
                    phone: job.phone,
                    town: job.town,
                    serviceName: job.serviceName,
                    scheduledOn: job.scheduledOn ?? "",
                    spoken: job.spoken,
                    totalCents: job.totalCents,
                  }}
                />
              </div>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}

function ToolLinks({ handoff }: { handoff: Handoff }) {
  const [message, setMessage] = useState("");
  const file = icsForQuote(handoff);

  function downloadCalendar() {
    if (!file) {
      setMessage("Add a date first. Then the visit can go on the calendar.");
      return;
    }
    const blob = new Blob([file.body], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.filename;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Calendar file downloaded. Open it to add the visit.");
  }

  return (
    <div className="tools">
      <div className="row-actions">
        <a className="secondary" href={mailtoQuote(handoff)}>
          Email
        </a>
        <a className="secondary" href={smsQuote(handoff)}>
          Text
        </a>
        <button className="secondary" type="button" onClick={downloadCalendar}>
          Add to calendar
        </button>
      </div>
      {message ? <p className="empty">{message}</p> : null}
    </div>
  );
}

function RatesPanel({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: (settings: Settings) => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [towns, setTowns] = useState(settings.serviceTowns.join("\n"));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const next: Settings = {
      ...draft,
      serviceTowns: towns.split("\n"),
    };
    try {
      const saved = openBook().saveSettings(next);
      if ("error" in saved) throw new Error(saved.error);
      setSettings(saved);
      setDraft(saved);
      setTowns(saved.serviceTowns.join("\n"));
      setMessage("Rates saved. New quotes use them. Jobs already in the book keep the price you gave.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Rates didn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel rates" onSubmit={(event) => void save(event)}>
      <h2>Your rates</h2>
      <p className="lede">
        The starter day rate is $600 so a quote has a number before you've set yours.
      </p>
      <div className="grid two" style={{ marginTop: 16 }}>
        <label>
          Day rate
          <input
            inputMode="decimal"
            value={draft.dayRateCents / 100}
            onChange={(event) => setDraft({ ...draft, dayRateCents: Math.round(Number(event.target.value || 0) * 100) })}
          />
        </label>
        <label>
          Round labor up to
          <select
            value={draft.roundToCents}
            onChange={(event) => setDraft({ ...draft, roundToCents: Number(event.target.value) })}
          >
            <option value={2500}>the next $25</option>
            <option value={500}>the next $5</option>
            <option value={100}>the next $1</option>
            <option value={0}>don't round</option>
          </select>
        </label>
        <label>
          Material markup, percent
          <input
            inputMode="decimal"
            value={draft.binMarkupBps / 100}
            onChange={(event) => setDraft({ ...draft, binMarkupBps: Math.round(Number(event.target.value || 0) * 100) })}
          />
        </label>
        <label>
          Travel fee outside your towns
          <input
            inputMode="decimal"
            value={draft.travelFeeCents / 100}
            onChange={(event) => setDraft({ ...draft, travelFeeCents: Math.round(Number(event.target.value || 0) * 100) })}
          />
        </label>
        <label>
          Towns with no travel fee
          <textarea value={towns} onChange={(event) => setTowns(event.target.value)} />
        </label>
      </div>
      <h2 style={{ marginTop: 22 }}>What materials cost you</h2>
      <p className="empty">Starter prices. Change them to what you actually pay. A quote uses these until you edit a line.</p>
      <div className="materials">
        {MATERIALS.map((item) => (
          <label className="cost-line" key={item.id}>
            <span>
              {item.name}
              <span className="unit">{item.unit}</span>
            </span>
            <input
              aria-label={`${item.name} cost`}
              inputMode="decimal"
              value={(draft.materialCosts[item.id] ?? item.defaultCents) / 100}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  materialCosts: {
                    ...draft.materialCosts,
                    [item.id]: Math.max(0, Math.round(Number(event.target.value || 0) * 100)),
                  },
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="checks" style={{ marginTop: 16 }}>
        <label>
          <input
            type="checkbox"
            checked={draft.halfDayMinimum}
            onChange={(event) => setDraft({ ...draft, halfDayMinimum: event.target.checked })}
          />
          <span>A visit is at least half a day.</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.donationsSameDay}
            onChange={(event) => setDraft({ ...draft, donationsSameDay: event.target.checked })}
          />
          <span>Donations leave the same day. Say so on the quote.</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.comebackIncluded}
            onChange={(event) => setDraft({ ...draft, comebackIncluded: event.target.checked })}
          />
          <span>If it doesn't hold, one return visit is included.</span>
        </label>
      </div>
      {message ? <p className="note">{message}</p> : null}
      <div className="row-actions">
        <button className="primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save rates"}
        </button>
      </div>
    </form>
  );
}

function toInput(draft: Draft): QuoteInput {
  return {
    service: draft.service,
    spaceIds: draft.spaceIds,
    rooms: draft.rooms,
    condition: draft.condition,
    materials: draft.materials,
    ownedCreditCents: draft.ownedCreditCents,
    town: draft.town,
  };
}

function updateMaterial(
  setDraft: Dispatch<SetStateAction<Draft>>,
  index: number,
  patch: Partial<MaterialLine>,
) {
  setDraft((current) => ({
    ...current,
    materials: current.materials.map((line, i) => (i === index ? { ...line, ...patch } : line)),
  }));
}

function changeMaterialQty(
  setDraft: Dispatch<SetStateAction<Draft>>,
  onEdit: () => void,
  index: number,
  qty: number,
) {
  onEdit();
  setDraft((current) => ({
    ...current,
    materials:
      qty <= 0
        ? current.materials.filter((_, i) => i !== index)
        : current.materials.map((line, i) => (i === index ? { ...line, qty } : line)),
  }));
}

async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 1280;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This photo didn't load.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(body?.error ?? "Daybook couldn't load.");
  return body as T;
}

async function sendJson<T>(url: string, payload: unknown, method = "POST"): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(body?.error ?? "That didn't save.");
  return body as T;
}
