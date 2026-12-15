import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_ORGANIZER, hashPassword, sealPassword } from "./auth.ts";
import { openBook } from "./book.ts";
import { planDay } from "./day.ts";
import { DEFAULT_SETTINGS } from "./pricing.ts";
import { DEMO_MAYA_JOB, demoShelf } from "./sample.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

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
  assert.equal(plan.next?.clientName, "Maya Ellis");
  assert.equal(plan.next?.action, "calendar");
  assert.equal(plan.waiting.some((card) => card.clientName === "Sam Reyes" && card.action === "call"), true);
  assert.equal(plan.waiting.some((card) => card.clientName === "Jordan Hale" && card.action === "deposit"), true);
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
  assert.equal(planDay(next.jobs, "2026-12-07", leads).next?.clientName, "Maya Ellis");
});

test("the sample says it's a sample, and Start my own opens her empty book with her name and day rate", async () => {
  const book = openBook(memory());
  assert.equal(book.plantDemo("2026-12-07").sample, true);
  assert.equal("error" in book.startOwn({ businessName: " ", dayRateCents: 60000 }), true);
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

test("create account can default the business name and day rate, and an email username is stored", async () => {
  const book = openBook(memory());
  const own = book.startOwn({ username: "sarah@example.com", ...(await sealPassword("tidy-nest-book")) });
  assert.ok(!("error" in own));
  assert.equal(own.settings.businessName, "");
  assert.equal(own.settings.dayRateCents, DEFAULT_SETTINGS.dayRateCents);
  assert.equal(own.crew[0]?.username, "sarah@example.com");
  assert.equal(own.sample, false);
});

test("an empty phone can open the public demo login without a prior seed", async () => {
  const book = openBook(memory());
  const opened = book.openSeededDemo("2026-12-07");
  assert.ok(!("error" in opened));
  assert.equal(opened.sample, true);
  assert.equal(opened.peek === true, false);
  assert.equal(opened.jobs.length, 10);
  assert.equal(opened.signedIn, opened.crew.find((member) => member.role === "owner")?.id);
  assert.equal(opened.crew.find((member) => member.role === "owner")?.username, DEMO_ORGANIZER.username);
  assert.equal(JSON.stringify(opened).includes(DEMO_ORGANIZER.password), false);
  const hash = await hashPassword(DEMO_ORGANIZER.password, book.saltFor(DEMO_ORGANIZER.username));
  const signed = book.signInWith(DEMO_ORGANIZER.username, hash);
  assert.ok(!("error" in signed));
  const again = book.openSeededDemo("2026-12-08");
  assert.ok(!("error" in again));
  assert.equal(again.jobs.length, opened.jobs.length);
});

test("the demo login does not replace a real account", async () => {
  const book = openBook(memory());
  const own = book.startOwn({ username: "krista", ...(await sealPassword("tidy-nest-book")) });
  assert.ok(!("error" in own));
  const blocked = book.openSeededDemo("2026-12-07");
  assert.deepEqual(blocked, { error: "This phone already has an account. Log in with it." });
  assert.equal(book.load().crew[0]?.username, "krista");
  assert.equal(book.load().sample, false);
  assert.equal(book.load().jobs.length, 0);
});
