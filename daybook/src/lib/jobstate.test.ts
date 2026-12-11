import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { accounts, sourceLabel } from "./clients.ts";
import { planDay } from "./day.ts";
import { commandCenter } from "./home.ts";
import { jobFace, personFace, type JobFace } from "./jobstate.ts";
import { demoShelf } from "./sample.ts";

const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
const homeScreen = readFileSync(new URL("../components/home.tsx", import.meta.url), "utf8");

test("every sample client shows the same status and next action on Home, Today, Clients, and Business", () => {
  const today = "2026-12-10";
  const shelf = demoShelf(today);
  const home = commandCenter(shelf.jobs, shelf.clients, today);
  const leads = shelf.clients.map((person) => ({
    id: person.id,
    name: person.name,
    phone: person.phone,
    town: person.town,
    from: sourceLabel(person.source),
    reached: person.reached,
  }));
  const plan = planDay(shelf.jobs, today, leads);
  const todayCards = [plan.next, ...plan.waiting].filter((card) => card !== null);
  const rows = accounts(shelf.clients, shelf.jobs, today);
  const maya = shelf.jobs.find((job) => job.clientName === "Maya Ellis");
  assert.equal(maya?.onCalendar, false);
  assert.equal(home.week.some((row) => row.name === "Maya Ellis" && row.statusText === "Booked" && row.nextAction === "On the books"), true);

  for (const person of shelf.clients) {
    const jobs = shelf.jobs.filter((job) => job.clientId === person.id);
    const face: JobFace = jobs.length === 0 ? personFace(person) : jobFace(jobs[0]!);
    const client = rows.find((row) => row.person.id === person.id);
    assert.equal(client?.statusText, face.statusText, person.name);
    assert.equal(client?.next, face.nextAction, person.name);

    const homeRows = [...home.book, ...home.week, ...home.waiting, ...home.fresh].filter((row) => row.name === person.name);
    assert.ok(homeRows.length > 0, person.name);
    for (const row of homeRows) {
      assert.equal(row.statusText, face.statusText, person.name);
      assert.equal(row.nextAction, face.nextAction, person.name);
    }
    if (home.next?.clientId === person.id || home.next?.line && todayCards.some((card) => card.clientName === person.name && card.id === home.next?.jobId)) {
      if (home.next.clientId === person.id || jobs.some((job) => job.id === home.next?.jobId)) {
        assert.equal(home.next.statusText, face.statusText, person.name);
        assert.equal(home.next.nextAction, face.nextAction, person.name);
      }
    }

    const cards = todayCards.filter((card) => card.clientName === person.name);
    assert.ok(cards.length > 0, person.name);
    for (const card of cards) {
      assert.equal(card.statusText, face.statusText, person.name);
      assert.equal(card.label, face.nextAction, person.name);
    }

    for (const job of jobs) {
      const business = jobFace(job);
      assert.equal(business.statusText, face.statusText, person.name);
      assert.equal(business.nextAction, face.nextAction, person.name);
    }
  }

  assert.match(screen, /\{jobFace\(job\)\.statusText\} · \{jobFace\(job\)\.nextAction\}/);
  assert.match(screen, /\{card\.statusText\} · \{card\.label\}/);
  assert.match(homeScreen, /desk\.next\.statusText/);
  assert.match(homeScreen, /desk\.next\.nextAction/);
  assert.doesNotMatch(screen, />\s*Send the estimate\s*</);
  assert.doesNotMatch(screen, />\s*Put it on the calendar\s*</);
  assert.doesNotMatch(screen, />\s*The deposit is in\s*</);
});
