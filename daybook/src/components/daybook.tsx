"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import {
  BIN_PRESETS,
  CONDITIONS,
  DEFAULT_SETTINGS,
  SERVICES,
  SPACES,
  defaultSpaces,
  formatDays,
  formatMoney,
  priceQuote,
  type BinLine,
  type ConditionId,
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
  binsCents: number;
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
  bins: BinLine[];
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
  bins: [],
  ownedCreditCents: 0,
};

export function Daybook() {
  const [tab, setTab] = useState<Tab>("quote");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [draft, setDraft] = useState<Draft>(starter);
  const [banner, setBanner] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void Promise.all([getJson<Settings>("/api/settings"), getJson<{ jobs: Job[] }>("/api/jobs")])
      .then(([nextSettings, nextJobs]) => {
        setSettings(nextSettings);
        setJobs(nextJobs.jobs);
      })
      .catch((error: Error) => setLoadError(error.message));
  }, []);

  const rates = settings ?? DEFAULT_SETTINGS;
  const input = useMemo(() => toInput(draft), [draft]);
  const priced = useMemo(() => priceQuote(input, rates), [input, rates]);

  async function saveQuote() {
    if (!priced.ok) return;
    setSaving(true);
    setBanner("");
    try {
      const saved = await sendJson<{ job: Job }>("/api/jobs", {
        clientName: draft.clientName,
        phone: draft.phone,
        email: draft.email,
        notes: draft.notes,
        scheduledOn: draft.scheduledOn,
        input,
      });
      setJobs((current) => [saved.job, ...current.filter((job) => job.id !== saved.job.id)]);
      setTab("jobs");
      setBanner(`Saved ${saved.job.clientName} at ${formatMoney(saved.job.laborCents)} for the job.`);
    } catch (error) {
      setBanner(error instanceof Error ? error.message : "The quote didn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app">
      <header className="top">
        <div>
          <p className="eyebrow">{rates.businessName}</p>
          <h1>Daybook</h1>
          <p className="lede">A flat price for the work, bins kept separate, and every job in one book.</p>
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

      {loadError ? <p className="banner error">{loadError}</p> : null}
      {banner ? <p className="banner">{banner}</p> : null}

      {tab === "quote" ? (
        <QuotePanel
          draft={draft}
          setDraft={setDraft}
          towns={rates.serviceTowns}
          priced={priced}
          saving={saving}
          onSave={() => void saveQuote()}
        />
      ) : null}
      {tab === "jobs" ? <JobsPanel jobs={jobs} setJobs={setJobs} /> : null}
      {tab === "rates" && settings ? <RatesPanel settings={settings} setSettings={setSettings} /> : null}
      {tab === "rates" && !settings ? <p className="empty">Loading rates…</p> : null}
    </main>
  );
}

function QuotePanel({
  draft,
  setDraft,
  towns,
  priced,
  saving,
  onSave,
}: {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  towns: string[];
  priced: ReturnType<typeof priceQuote>;
  saving: boolean;
  onSave: () => void;
}) {
  const roomsOnly = draft.service === "whole-home" || draft.service === "move-in";
  const fixedVisit = draft.service === "dorm";
  const canSave = priced.ok && draft.clientName.trim() !== "" && !saving;
  const labor = priced.ok ? priced.quote.laborCents : 0;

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

  async function copyQuote() {
    if (!priced.ok) return;
    await navigator.clipboard.writeText(priced.quote.spoken.join("\n"));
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
          <h2>Bins and labels</h2>
          <div className="chips">
            {BIN_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="preset"
                onClick={() => setDraft({ ...draft, bins: [...draft.bins, { ...preset, qty: 1 }] })}
              >
                Add {preset.label.toLowerCase()}
              </button>
            ))}
          </div>
          {draft.bins.length > 0 ? (
            <div className="bin-head" style={{ marginTop: 12 }}>
              <span>Item</span>
              <span>Qty</span>
              <span>Cost</span>
              <span />
            </div>
          ) : (
            <p className="empty">Starter costs. Change them to what you actually pay. Nothing is added until you do.</p>
          )}
          {draft.bins.map((line, index) => (
            <div className="bin-line" key={`${line.label}-${index}`}>
              <input
                aria-label="Bin name"
                value={line.label}
                onChange={(event) => updateBin(setDraft, index, { label: event.target.value })}
              />
              <input
                aria-label="Quantity"
                inputMode="numeric"
                value={line.qty}
                onChange={(event) => updateBin(setDraft, index, { qty: Number(event.target.value) })}
              />
              <input
                aria-label="Unit cost in dollars"
                inputMode="decimal"
                value={line.unitCostCents / 100}
                onChange={(event) =>
                  updateBin(setDraft, index, { unitCostCents: Math.round(Number(event.target.value || 0) * 100) })
                }
              />
              <button
                type="button"
                className="icon"
                aria-label="Remove bin"
                onClick={() => setDraft((current) => ({ ...current, bins: current.bins.filter((_, i) => i !== index) }))}
              >
                ×
              </button>
            </div>
          ))}
          <label style={{ marginTop: 8 }}>
            Credit for what they already own
            <input
              inputMode="decimal"
              value={draft.ownedCreditCents / 100}
              onChange={(event) =>
                setDraft({ ...draft, ownedCreditCents: Math.max(0, Math.round(Number(event.target.value || 0) * 100)) })
              }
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
                <span>Bins and labels</span>
                <span>{formatMoney(priced.quote.binsCents)}</span>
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
      const saved = await sendJson<{ job: Job }>(`/api/jobs/${id}`, body, "PATCH");
      setJobs((current) => current.map((job) => (job.id === id ? saved.job : job)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That change didn't save.");
    }
  }

  async function remove(job: Job) {
    if (!window.confirm(`Remove ${job.clientName} from the book? The price stays gone.`)) return;
    const response = await fetch(`/api/jobs/${job.id}`, { method: "DELETE" });
    if (!response.ok) {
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
                  Bins {formatMoney(job.binsCents)} · Travel {formatMoney(job.travelCents)} · Client pays{" "}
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
              </div>
            ) : null}
          </article>
        );
      })}
    </section>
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
      const saved = await sendJson<Settings>("/api/settings", next, "PUT");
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
        The starter day rate is $600 so a quote has a number before you've set one. It is not what organizers charge in
        Nashville. Change it.
      </p>
      <div className="grid two" style={{ marginTop: 16 }}>
        <label>
          Business name
          <input value={draft.businessName} onChange={(event) => setDraft({ ...draft, businessName: event.target.value })} />
        </label>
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
          Bin markup, percent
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
    bins: draft.bins,
    ownedCreditCents: draft.ownedCreditCents,
    town: draft.town,
  };
}

function updateBin(
  setDraft: Dispatch<SetStateAction<Draft>>,
  index: number,
  patch: Partial<BinLine>,
) {
  setDraft((current) => ({
    ...current,
    bins: current.bins.map((line, i) => (i === index ? { ...line, ...patch } : line)),
  }));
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
