import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import { DEFAULT_SETTINGS, priceQuote } from "./pricing.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

const input = {
  service: "reset",
  spaceIds: ["pantry"],
  rooms: 1,
  condition: "typical",
  materials: [],
  ownedCreditCents: 0,
  town: "Franklin",
};

test("a saved quote keeps the price after the day rate changes", () => {
  const book = openBook(memory());
  const priced = priceQuote(input, DEFAULT_SETTINGS);
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  const saved = book.saveJob({ clientName: "Sarah", phone: "", email: "", notes: "", scheduledOn: "", input });
  assert.equal("job" in saved, true);
  if (!("job" in saved)) return;
  assert.equal(saved.job.laborCents, priced.quote.laborCents);
  assert.equal(saved.job.town, "Franklin");

  const rates = book.saveSettings({ ...book.load().settings, dayRateCents: 80000 });
  assert.equal("error" in rates, false);
  assert.equal(book.load().jobs[0]?.laborCents, priced.quote.laborCents);
});

test("a job can move through the book and then leave it", () => {
  const book = openBook(memory());
  const saved = book.saveJob({ clientName: "Sarah", input });
  assert.equal("job" in saved, true);
  if (!("job" in saved)) return;
  const updated = book.updateJob(saved.job.id, { status: "booked", scheduledOn: "2026-12-15" });
  assert.equal("job" in (updated ?? {}), true);
  if (!updated || !("job" in updated)) return;
  assert.equal(updated.job.status, "booked");
  assert.equal(updated.job.scheduledOn, "2026-12-15");
  assert.equal(book.deleteJob(saved.job.id), true);
  assert.equal(book.load().jobs.length, 0);
});

test("a day rate outside her range is refused", () => {
  const book = openBook(memory());
  const saved = book.saveSettings({ ...book.load().settings, dayRateCents: 100 });
  assert.equal("error" in saved, true);
});

test("a broken book opens with the starter rates", () => {
  const store = memory();
  store.setItem("neatly-nash-daybook", "{");
  const book = openBook(store);
  assert.equal(book.load().settings.dayRateCents, DEFAULT_SETTINGS.dayRateCents);
  assert.equal(book.load().jobs.length, 0);
});
