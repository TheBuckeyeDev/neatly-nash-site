import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import {
  DEFAULT_SETTINGS,
  PACE_AFTER_JOBS,
  bookedDays,
  firstGuessDays,
  paceByKind,
  paceFor,
  paceKind,
  priceQuote,
  type QuoteInput,
  type Settings,
  type VisitShape,
} from "./pricing.ts";

function input(overrides: Partial<QuoteInput> = {}): QuoteInput {
  return {
    service: "reset",
    spaceIds: ["pantry"],
    rooms: 6,
    condition: "packed",
    materials: [],
    ownedCreditCents: 0,
    town: "Franklin",
    ...overrides,
  };
}

function visit(overrides: Partial<VisitShape> = {}): VisitShape {
  const { service, spaceIds, rooms, condition, donate } = input(overrides);
  return { service, spaceIds, rooms, condition, ...(donate ? { donate } : {}) };
}

function quote(value: QuoteInput, settings: Settings = DEFAULT_SETTINGS, jobs: Parameters<typeof paceFor>[1] = []) {
  const result = priceQuote(value, settings, paceFor(value, jobs));
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error(result.error);
  return result.quote;
}

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

const stuffedPantries = [
  { visit: visit(), actualDays: 2 },
  { visit: visit(), actualDays: 2 },
  { visit: visit(), actualDays: 2.25 },
];

test("a kind of work is the space and how full it was", () => {
  assert.deepEqual(paceKind(visit()), { kind: "reset|pantry|packed", name: "stuffed pantries" });
  assert.equal(paceKind(visit({ condition: "typical", spaceIds: ["closet"] }))?.name, "typical closets");
  assert.equal(
    paceKind(visit({ spaceIds: ["closet", "pantry"] }))?.kind,
    paceKind(visit({ spaceIds: ["pantry", "closet"] }))?.kind,
  );
  assert.equal(paceKind(visit({ spaceIds: ["closet", "pantry"] }))?.name, "stuffed pantry and closet resets");
  assert.equal(paceKind(visit({ service: "whole-home", spaceIds: [], condition: "typical" }))?.name, "typical whole homes");
  assert.equal(paceKind(visit({ service: "tune-up", condition: "kept-up" }))?.name, "neat pantry tune-ups");
  assert.equal(paceKind(visit({ spaceIds: [] })), null);
});

test("the first guess is the tables before pace, minimum, or rounding", () => {
  assert.equal(firstGuessDays(visit()), 1.6);
  assert.equal(firstGuessDays(visit({ service: "tune-up" })), 0.65);
  assert.equal(firstGuessDays(visit({ service: "whole-home", rooms: 4, condition: "typical" })), 3);
  assert.equal(firstGuessDays(visit({ spaceIds: ["lunch"], condition: "typical" })), 0.25);
});

test("the edit's time is part of the first guess, and pace applies after it", () => {
  assert.equal(firstGuessDays(visit({ condition: "typical", donate: true })), 1.25);
  const donated = Array.from({ length: 3 }, () => ({ visit: visit({ condition: "typical", donate: true }), actualDays: 1.25 }));
  assert.equal(paceFor(input({ condition: "typical" }), donated)?.factor, 1);
  const slow = Array.from({ length: 3 }, () => ({ visit: visit({ condition: "typical" }), actualDays: 1.2 }));
  const priced = quote(input({ condition: "typical", donate: true }), DEFAULT_SETTINGS, slow);
  assert.equal(priced.laborDays, 1.5);
  assert.ok(priced.lines.some((line) => line.label === "Edit"));
});

test("the book keeps Donate on the visit it learns from", () => {
  const book = openBook(memory());
  const saved = book.saveJob({ clientName: "Sam", input: input({ donate: true }) });
  assert.ok("job" in saved);
  if (!("job" in saved)) return;
  assert.equal(saved.job.visit?.donate, true);
  assert.equal(book.load().jobs[0]?.visit?.donate, true);
});

test("pace waits for three finished jobs of the same kind", () => {
  assert.equal(PACE_AFTER_JOBS, 3);
  const two = stuffedPantries.slice(0, 2);
  assert.equal(paceFor(input(), two), null);
  assert.equal(paceByKind(two).get("reset|pantry|packed")?.jobs, 2);
  const before = quote(input(), DEFAULT_SETTINGS, two);
  assert.equal(before.laborDays, 1.75);
  assert.equal(before.paceNote, null);
});

test("after three stuffed pantries that ran long, the next stuffed pantry rises and says why", () => {
  const pace = paceFor(input(), stuffedPantries);
  assert.equal(pace?.jobs, 3);
  assert.equal(pace?.factor, 1.3);

  const before = quote(input());
  const after = quote(input(), DEFAULT_SETTINGS, stuffedPantries);
  assert.equal(before.laborDays, 1.75);
  assert.equal(after.laborDays, 2.25);
  assert.equal(after.laborCents, 135000);
  assert.equal(after.paceNote, "From 3 finished stuffed pantries, you run 1.3× your first guess.");
  assert.ok(after.lines.some((line) => line.label === "From 3 finished stuffed pantries"));
});

test("one kind's pace leaves other kinds alone", () => {
  const closet = quote(input({ spaceIds: ["closet"] }), DEFAULT_SETTINGS, stuffedPantries);
  assert.equal(closet.laborDays, 1.75);
  assert.equal(closet.paceNote, null);
  const typical = quote(input({ condition: "typical" }), DEFAULT_SETTINGS, stuffedPantries);
  assert.equal(typical.laborDays, 1);
});

test("a kind's pace takes the place of the one global measured factor", () => {
  const global = { ...DEFAULT_SETTINGS, measuredFactor: 1.5 };
  const unlearned = quote(input({ spaceIds: ["closet"] }), global, stuffedPantries);
  assert.equal(unlearned.laborDays, 2.5);
  assert.match(unlearned.paceNote ?? "", /×1\.5/);
  const learned = quote(input(), global, stuffedPantries);
  assert.equal(learned.laborDays, 2.25);
});

test("pace stays between half and double", () => {
  const slow = Array.from({ length: 3 }, () => ({ visit: visit({ condition: "typical" }), actualDays: 5 }));
  assert.equal(paceFor(input({ condition: "typical" }), slow)?.factor, 2);
  assert.equal(quote(input({ condition: "typical" }), DEFAULT_SETTINGS, slow).laborDays, 2);

  const quick = Array.from({ length: 3 }, () => ({ visit: visit({ condition: "typical" }), actualDays: 0.25 }));
  assert.equal(paceFor(input({ condition: "typical" }), quick)?.factor, 0.5);
  assert.equal(quote(input({ condition: "typical" }), DEFAULT_SETTINGS, quick).laborDays, 0.5);
});

test("an even pace still shows the evidence", () => {
  const even = Array.from({ length: 4 }, () => ({ visit: visit({ condition: "typical" }), actualDays: 1 }));
  const priced = quote(input({ condition: "typical" }), DEFAULT_SETTINGS, even);
  assert.equal(priced.laborDays, 1);
  assert.equal(priced.paceNote, "From 4 finished typical pantries, you run right on your first guess.");
});

test("jobs without a visit or an actual are left out", () => {
  const paces = paceByKind([
    { actualDays: 2 },
    { visit: visit(), actualDays: null },
    { visit: visit(), actualDays: 0 },
    { visit: { ...visit(), service: "nope" as never }, actualDays: 2 },
  ]);
  assert.equal(paces.size, 0);
});

test("how long it took starts from the booked hours", () => {
  assert.equal(bookedDays({ laborDays: 1, startsAt: "09:00", endsAt: "15:00" }), 0.75);
  assert.equal(bookedDays({ laborDays: 1, startsAt: "09:00", endsAt: "17:00" }), 1);
  assert.equal(bookedDays({ laborDays: 0.5, startsAt: "09:00", endsAt: "10:00" }), 0.25);
  assert.equal(bookedDays({ laborDays: 0.75 }), 0.75);
  assert.equal(bookedDays({ laborDays: 2.25, startsAt: "09:00", endsAt: "17:00" }), 2.25);
  assert.equal(bookedDays({ startsAt: "17:00", endsAt: "09:00" }), 1);
  assert.equal(bookedDays({}), 1);
  assert.equal(bookedDays({ laborDays: 1, startsAt: "09:00", endsAt: "15:00" }, 6), 1);
});

test("the book prices a new stuffed pantry from her finished ones, and saved quotes keep their lines", () => {
  const book = openBook(memory());
  const ids: string[] = [];
  for (const actualDays of [2, 2, 2.25]) {
    const saved = book.saveJob({ clientName: "Sam", input: input() });
    assert.ok("job" in saved);
    if (!("job" in saved)) return;
    ids.push(saved.job.id);
    book.updateJob(saved.job.id, { depositOn: "2026-12-01", scheduledOn: "2026-12-02" });
    const done = book.updateJob(saved.job.id, { status: "done", actualDays });
    assert.ok(done && "job" in done);
  }
  const firstLines = book.load().jobs.find((job) => job.id === ids[0])?.lines;
  assert.equal(firstLines?.some((line) => line.label.startsWith("From ")), false);

  const next = book.saveJob({ clientName: "Ava", input: input() });
  assert.ok("job" in next);
  if (!("job" in next)) return;
  assert.equal(next.job.laborDays, 2.25);
  assert.equal(next.job.laborCents, 135000);
  assert.ok(next.job.lines.some((line) => line.detail === "From 3 finished stuffed pantries, you run 1.3× your first guess."));

  const stored = book.load().jobs.find((job) => job.id === ids[0]);
  assert.equal(stored?.laborCents, 105000);
  assert.deepEqual(stored?.lines, firstLines);
});
