import assert from "node:assert/strict";
import test from "node:test";
import { accounts, sourceLabel } from "./clients.ts";
import { planDay } from "./day.ts";
import { withNudges } from "./estimate.ts";
import { commandCenter } from "./home.ts";
import { jobFace, isBooked } from "./jobstate.ts";
import { bookings, pipeline } from "./pipeline.ts";
import { DEMO_MAYA, demoMessages, demoShelf } from "./sample.ts";

type Seen = { screen: "Home" | "Today" | "Clients" | "Business"; client: string; job: string | null; status?: string; next?: string };

/** What each of the four tabs puts on screen for a client, read from the same functions the tabs render. */
function onScreens(today: string): { seen: Seen[]; names: Map<string, string> } {
  const shelf = demoShelf(today);
  const jobs = withNudges(shelf.jobs, demoMessages(), today);
  const clientOf = (jobId: string) => jobs.find((job) => job.id === jobId)?.clientId ?? jobId;
  const seen: Seen[] = [];

  const home = commandCenter(jobs, shelf.clients, today, [], demoMessages());
  if (home.next) {
    seen.push({ screen: "Home", client: home.next.clientId ?? "", job: home.next.jobId, next: home.next.label });
  }
  for (const row of [...home.week, ...home.waiting, ...home.book]) {
    if (row.status) seen.push({ screen: "Home", client: clientOf(row.id), job: row.id, status: row.status, next: row.next });
  }

  const leads = shelf.clients.map((person) => ({ ...person, from: sourceLabel(person.source) }));
  const day = planDay(jobs, today, leads);
  for (const card of [day.next, ...day.waiting]) {
    if (!card) continue;
    const job = card.kind === "job" ? card.id : null;
    seen.push({ screen: "Today", client: job ? clientOf(job) : card.id, job, status: card.status, next: card.label });
  }

  for (const row of accounts(shelf.clients, jobs, today)) {
    seen.push({ screen: "Clients", client: row.person.id, job: row.jobId, status: row.status, next: row.next });
  }
  for (const stage of pipeline(shelf.clients, jobs, today).stages) {
    for (const person of stage.people) {
      seen.push({ screen: "Clients", client: person.id, job: null, status: person.status, next: person.next });
    }
  }

  for (const { job, face } of bookings(jobs, today).rows) {
    seen.push({ screen: "Business", client: job.clientId ?? "", job: job.id, status: face.statusText, next: face.nextAction });
  }
  return { seen, names: new Map(shelf.clients.map((person) => [person.id, person.name])) };
}

/** Every pair of screens that word the same client's work differently. */
function disagreements(seen: readonly Seen[], names: Map<string, string>): string[] {
  const problems: string[] = [];
  const byClient = new Map<string, Seen[]>();
  for (const row of seen) byClient.set(row.client, [...(byClient.get(row.client) ?? []), row]);
  for (const [client, rows] of byClient) {
    for (const field of ["status", "next"] as const) {
      const said = rows.filter((row) => row[field] !== undefined);
      for (const row of said) {
        const other = said.find((item) => item[field] !== row[field]);
        if (other) {
          problems.push(`${names.get(client) ?? client}: ${row.screen} says "${row[field]}", ${other.screen} says "${other[field]}"`);
        }
      }
    }
  }
  return [...new Set(problems)];
}

const SAMPLE_DAY = "2026-12-11";

for (const [label, offset] of [
  ["the day the sample opens", 0],
  ["Maya's visit day", 2],
  ["the day after Maya's visit", 3],
  ["two weeks on", 14],
] as const) {
  test(`Home, Today, Clients, and Business say the same thing for every sample client on ${label}`, () => {
    const date = new Date(`${SAMPLE_DAY}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    const today = date.toISOString().slice(0, 10);
    const { seen, names } = onScreens(today);
    assert.deepEqual(disagreements(seen, names), []);
    for (const id of names.keys()) {
      assert.equal(seen.some((row) => row.screen === "Clients" && row.client === id), true, `${names.get(id)} is missing from Clients`);
    }
  });
}

test("the check above catches two screens that disagree", () => {
  const { seen, names } = onScreens(SAMPLE_DAY);
  const jordan = seen.find((row) => names.get(row.client) === "Jordan Hale" && row.screen === "Clients");
  assert.ok(jordan);
  const broken = [...seen, { ...jordan, screen: "Today" as const, next: "Pick a day" }];
  assert.match(disagreements(broken, names).join("\n"), /Jordan Hale: .*"Pick a day"/);
});

test("the sample book is consistent: each job's facts match its state", () => {
  const shelf = demoShelf(SAMPLE_DAY);
  for (const job of shelf.jobs) {
    const face = jobFace(job, SAMPLE_DAY);
    const states = job.transitions?.map((row) => row.state) ?? [];
    assert.equal(states.at(-1), job.status, `${job.clientName}'s last step is its status`);
    assert.equal([...(job.transitions ?? [])].every((row, index, all) => index === 0 || all[index - 1]!.at <= row.at), true);
    if (states.includes("estimate_sent")) assert.ok(job.sentAt, `${job.clientName} has a sent date`);
    if (states.includes("deposit_paid")) assert.ok(job.depositOn, `${job.clientName} has a deposit date`);
    if (face.stage === "booked") assert.ok(job.depositOn, `${job.clientName} is booked on a deposit`);
    if (job.status === "scheduled") assert.ok(job.scheduledOn);
    if (face.stage === "quoted") assert.equal(job.scheduledOn, null);
  }
});

test("Maya, booked two days out, is in This week on Home", () => {
  const shelf = demoShelf(SAMPLE_DAY);
  const home = commandCenter(shelf.jobs, shelf.clients, SAMPLE_DAY);
  assert.equal(home.next?.clientId, DEMO_MAYA);
  assert.equal(home.week.some((row) => row.name === "Maya Ellis"), true);
  assert.equal(
    home.week.length,
    shelf.jobs.filter((job) => job.status === "scheduled" && job.scheduledOn && job.scheduledOn <= "2026-12-17").length,
  );
  const business = shelf.jobs.filter((job) => isBooked(job)).length;
  const clients = pipeline(shelf.clients, shelf.jobs, SAMPLE_DAY).stages.find((stage) => stage.id === "booked")?.count;
  assert.equal(business, clients);
});
