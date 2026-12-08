import { sql } from "./db";
import { PRODUCT_NAME } from "./product";
import {
  parseQuoteInput,
  priceQuote,
  serviceName,
  type Quote,
  type QuoteLine,
  type Settings,
} from "./pricing";
import {
  cleanDate,
  cleanPerson,
  isJobStatus,
  settingsFromRow,
  type JobStatus,
} from "./records";

type SettingsRow = {
  business_name: string;
  day_rate_cents: number;
  half_day_minimum: boolean;
  round_to_cents: number;
  bin_markup_bps: number;
  travel_fee_cents: number;
  service_towns: string;
  comeback_included: boolean;
  donations_same_day: boolean;
  hours_per_day?: number | string | null;
};

type JobRow = {
  id: string;
  client_name: string;
  phone: string;
  email: string;
  town: string;
  service: string;
  status: string;
  labor_cents: number;
  bins_cents: number;
  travel_cents: number;
  quote_json: string;
  scheduled_on: string | null;
  notes: string;
  updated_at: string | Date;
};

export type JobView = {
  id: string;
  clientName: string;
  phone: string;
  email: string;
  town: string;
  service: string;
  serviceName: string;
  status: string;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  spoken: string[];
  lines: QuoteLine[];
  calendarNote: string | null;
  warnings: string[];
  scheduledOn: string | null;
  notes: string;
  updatedAt: string;
};

export async function readSettings(owner: string): Promise<Settings> {
  const rows = await sql<SettingsRow>("select * from settings where owner = $1", [owner]);
  return settingsFromRow(rows[0]);
}

export async function writeSettings(owner: string, settings: Settings): Promise<void> {
  await sql(
    `insert into settings (
      owner, business_name, day_rate_cents, half_day_minimum, round_to_cents,
      bin_markup_bps, travel_fee_cents, service_towns, material_costs, comeback_included, donations_same_day,
      hours_per_day, updated_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now())
    on conflict (owner) do update set
      business_name = excluded.business_name,
      day_rate_cents = excluded.day_rate_cents,
      half_day_minimum = excluded.half_day_minimum,
      round_to_cents = excluded.round_to_cents,
      bin_markup_bps = excluded.bin_markup_bps,
      travel_fee_cents = excluded.travel_fee_cents,
      service_towns = excluded.service_towns,
      material_costs = excluded.material_costs,
      comeback_included = excluded.comeback_included,
      donations_same_day = excluded.donations_same_day,
      hours_per_day = excluded.hours_per_day,
      updated_at = now()`,
    [
      owner,
      settings.businessName,
      settings.dayRateCents,
      settings.halfDayMinimum,
      settings.roundToCents,
      settings.binMarkupBps,
      settings.travelFeeCents,
      JSON.stringify(settings.serviceTowns),
      JSON.stringify(settings.materialCosts),
      settings.comebackIncluded,
      settings.donationsSameDay,
      settings.hoursPerDay,
    ],
  );
}

export async function listJobs(owner: string): Promise<JobView[]> {
  const rows = await sql<JobRow>(
    `select id, client_name, phone, email, town, service, status, labor_cents, bins_cents,
            travel_cents, quote_json, scheduled_on, notes, updated_at
     from jobs where owner = $1 order by updated_at desc limit 200`,
    [owner],
  );
  return rows.map(toJob);
}

export async function createJob(owner: string, body: unknown): Promise<JobView | { error: string }> {
  if (!body || typeof body !== "object") return { error: "The job was empty." };
  const record = body as Record<string, unknown>;
  const clientName = cleanPerson(record.clientName, 120);
  if (clientName === "") return { error: "Add the client's name before saving." };
  const phone = cleanPerson(record.phone, 40);
  const email = cleanPerson(record.email, 120);
  const notes = cleanPerson(record.notes, 4000);
  const scheduled = cleanDate(record.scheduledOn);
  if (scheduled && typeof scheduled === "object") return scheduled;

  const input = parseQuoteInput(record.input);
  if ("error" in input) return input;
  const settings = await readSettings(owner);
  const priced = priceQuote(input, settings);
  if (!priced.ok) return { error: priced.error };

  const id = crypto.randomUUID();
  const quote = priced.quote;
  const rows = await sql<JobRow>(
    `insert into jobs (
      id, owner, client_name, phone, email, town, service, status,
      labor_cents, bins_cents, travel_cents, quote_json, scheduled_on, notes
    ) values ($1,$2,$3,$4,$5,$6,$7,'quoted',$8,$9,$10,$11,$12,$13)
    returning id, client_name, phone, email, town, service, status, labor_cents, bins_cents,
              travel_cents, quote_json, scheduled_on, notes, updated_at`,
    [
      id,
      owner,
      clientName,
      phone,
      email,
      input.town,
      input.service,
      quote.laborCents,
      quote.materialsCents,
      quote.travelCents,
      JSON.stringify({ spoken: quote.spoken, lines: quote.lines, calendarNote: quote.calendarNote, warnings: quote.warnings }),
      scheduled,
      notes,
    ],
  );
  const job = rows[0];
  if (!job) return { error: "The job didn't save." };
  return toJob(job);
}

export async function updateJob(owner: string, id: string, body: unknown): Promise<JobView | { error: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!body || typeof body !== "object") return { error: "Nothing to update." };
  const record = body as Record<string, unknown>;
  const existing = await sql<JobRow>(
    `select id, client_name, phone, email, town, service, status, labor_cents, bins_cents,
            travel_cents, quote_json, scheduled_on, notes, updated_at
     from jobs where id = $1 and owner = $2`,
    [id, owner],
  );
  if (!existing[0]) return null;

  const status = typeof record.status === "string" ? record.status : existing[0].status;
  if (!isJobStatus(status)) return { error: `That status isn't one ${PRODUCT_NAME} uses.` };
  const clientName = record.clientName === undefined ? existing[0].client_name : cleanPerson(record.clientName, 120);
  if (clientName === "") return { error: "The client still needs a name." };
  const phone = record.phone === undefined ? existing[0].phone : cleanPerson(record.phone, 40);
  const email = record.email === undefined ? existing[0].email : cleanPerson(record.email, 120);
  const notes = record.notes === undefined ? existing[0].notes : cleanPerson(record.notes, 4000);
  const scheduled = record.scheduledOn === undefined ? existing[0].scheduled_on : cleanDate(record.scheduledOn);
  if (scheduled && typeof scheduled === "object") return scheduled;

  const rows = await sql<JobRow>(
    `update jobs set
      client_name = $3, phone = $4, email = $5, status = $6, scheduled_on = $7, notes = $8, updated_at = now()
     where id = $1 and owner = $2
     returning id, client_name, phone, email, town, service, status, labor_cents, bins_cents,
               travel_cents, quote_json, scheduled_on, notes, updated_at`,
    [id, owner, clientName, phone, email, status satisfies JobStatus, scheduled, notes],
  );
  return rows[0] ? toJob(rows[0]) : null;
}

export async function deleteJob(owner: string, id: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const rows = await sql<{ id: string }>("delete from jobs where id = $1 and owner = $2 returning id", [id, owner]);
  return Boolean(rows[0]);
}

function toJob(row: JobRow): JobView {
  const saved = readSnapshot(row.quote_json);
  return {
    id: row.id,
    clientName: row.client_name,
    phone: row.phone,
    email: row.email,
    town: row.town,
    service: row.service,
    serviceName: serviceName(row.service),
    status: row.status,
    laborCents: row.labor_cents,
    materialsCents: row.bins_cents,
    travelCents: row.travel_cents,
    totalCents: row.labor_cents + row.bins_cents + row.travel_cents,
    spoken: saved.spoken,
    lines: saved.lines,
    calendarNote: saved.calendarNote,
    warnings: saved.warnings,
    scheduledOn: row.scheduled_on,
    notes: row.notes,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function readSnapshot(raw: string): Pick<Quote, "spoken" | "lines" | "calendarNote" | "warnings"> {
  try {
    const parsed = JSON.parse(raw) as Partial<Quote>;
    return {
      spoken: Array.isArray(parsed.spoken) ? parsed.spoken.filter((line) => typeof line === "string") : [],
      lines: Array.isArray(parsed.lines) ? parsed.lines.filter(isLine) : [],
      calendarNote: typeof parsed.calendarNote === "string" ? parsed.calendarNote : null,
      warnings: Array.isArray(parsed.warnings) ? parsed.warnings.filter((line) => typeof line === "string") : [],
    };
  } catch {
    return { spoken: [], lines: [], calendarNote: null, warnings: [] };
  }
}

function isLine(value: unknown): value is QuoteLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  return typeof line.label === "string" && typeof line.detail === "string";
}
