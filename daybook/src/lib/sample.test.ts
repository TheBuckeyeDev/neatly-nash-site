import assert from "node:assert/strict";
import test from "node:test";
import { sealPassword } from "./auth.ts";
import { openBook } from "./book.ts";
import { planDay } from "./day.ts";
import { DEMO_PHOTO } from "./demophoto.ts";
import { DEMO_MAYA_JOB, demoRequests, demoShelf } from "./sample.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

test("sample photos sit on the client, and a sent estimate keeps its range", () => {
  const shelf = demoShelf("2026-12-10");
  const casey = shelf.clients.find((person) => person.name === "Casey Nguyen");
  const jordan = shelf.clients.find((person) => person.name === "Jordan Hale");
  assert.deepEqual(casey?.photoIds, [DEMO_PHOTO]);
  assert.deepEqual(jordan?.photoIds, [DEMO_PHOTO]);
  const requests = demoRequests("2026-12-10");
  const closet = requests.find((item) => item.clientId === jordan?.id);
  assert.equal(closet?.imageIds[0], DEMO_PHOTO);
  assert.ok(closet?.draft);
  assert.ok((closet?.draft?.lowCents ?? 0) < (closet?.draft?.highCents ?? 0));
  assert.equal(requests.find((item) => item.clientId === casey?.id)?.imageIds[0], DEMO_PHOTO);
});

test("a first open already has a next step", () => {
  const shelf = demoShelf("2026-12-07");
  const leads = shelf.clients.map((person) => ({
    id: person.id,
    name: person.name,
    phone: person.phone,
    town: person.town,
    from: person.source === "instagram" ? "From Instagram" : "",
    reached: person.reached,
  }));
  const plan = planDay(shelf.jobs, "2026-12-07", leads);
  assert.equal(plan.next?.clientName, "Casey Nguyen");
  assert.equal(plan.next?.statusText, "Booked");
  assert.equal(plan.next?.label, "On the books");
  assert.equal(plan.next?.action, "done");
  assert.equal(plan.waiting.some((card) => card.clientName === "Maya Ellis" && card.statusText === "Booked" && card.label === "On the books"), true);
  assert.equal(plan.waiting.some((card) => card.clientName === "Sam Reyes" && card.action === "call" && card.label === "Call them"), true);
  assert.equal(plan.waiting.some((card) => card.clientName === "Jordan Hale" && card.label === "Nudge them" && card.statusText === "Estimate out"), true);
});

test("sample data is planted once and does not replace her book", () => {
  const book = openBook(memory());
  const planted = book.plantDemo("2026-12-07");
  assert.equal(planted.clients.length, 12);
  assert.equal(planted.jobs.length, 10);
  assert.equal(book.deleteJob(DEMO_MAYA_JOB), true);
  const again = book.plantDemo("2026-12-07");
  assert.equal(again.jobs.length, 9);
  assert.equal(again.jobs.some((job) => job.clientName === "Jordan Hale"), true);
  assert.equal(again.jobs.some((job) => job.clientName === "Maya Ellis"), false);
});

test("the first sample day picks up the rest of the business", () => {
  const saved = new Map<string, string>();
  const memory = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
  const full = demoShelf("2026-12-07");
  saved.set(
    "neatly-nash-daybook",
    JSON.stringify({
      settings: full.settings,
      connections: full.connections,
      jobs: full.jobs.filter((job) => job.id === DEMO_MAYA_JOB || job.clientName === "Jordan Hale"),
      clients: full.clients.filter((person) => person.name === "Maya Ellis" || person.name === "Jordan Hale" || person.name === "Sam Reyes"),
    }),
  );
  const book = openBook(memory);
  const next = book.plantDemo("2026-12-07");
  assert.equal(next.clients.some((person) => person.name === "Avery Quinn"), true);
  assert.equal(next.clients.some((person) => person.name === "Drew Patel"), true);
  const leads = next.clients.map((person) => ({
    id: person.id,
    name: person.name,
    phone: person.phone,
    town: person.town,
    from: person.source === "instagram" ? "From Instagram" : "",
    reached: person.reached,
  }));
  assert.equal(planDay(next.jobs, "2026-12-07", leads).next?.clientName, "Casey Nguyen");
});

test("the sample says it's a sample, and Start my own opens her empty book with her name and day rate", async () => {
  const book = openBook(memory());
  assert.equal(book.plantDemo("2026-12-07").sample, true);
  assert.deepEqual(book.startOwn({ businessName: " ", dayRateCents: 60000 }), {
    error: "name",
    message: "Add your business name. Clients see it on estimates.",
  });
  assert.equal("error" in book.startOwn({ businessName: "Tidy Nest", dayRateCents: 0 }), true);
  const own = book.startOwn({ businessName: "Tidy Nest", dayRateCents: 72000, username: "tidy", ...(await sealPassword("tidy-nest-book")) });
  assert.ok(!("error" in own));
  assert.equal(own.sample, false);
  assert.equal(own.jobs.length, 0);
  assert.equal(own.clients.length, 0);
  assert.equal(own.settings.businessName, "Tidy Nest");
  assert.equal(own.settings.dayRateCents, 72000);
  assert.equal(own.crew.length, 1);
  assert.equal(own.crew[0]?.username, "tidy");
  assert.equal(JSON.stringify(own).includes("tidy-nest-book"), false);
  assert.equal(own.signedIn, own.crew[0]?.id);
  const reopened = book.plantDemo("2026-12-07");
  assert.equal(reopened.sample, false);
  assert.equal(reopened.jobs.length, 0);
});
