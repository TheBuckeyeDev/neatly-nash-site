import assert from "node:assert/strict";
import test from "node:test";
import { ledger, taxCsv } from "./ledger.ts";
import { demoExpenses, demoShelf } from "./sample.ts";

test("paid work is money in, an expense is money out, and open visits are still owed", () => {
  const shelf = demoShelf("2026-12-07");
  const books = ledger(shelf.jobs, demoExpenses("2026-12-07"));
  assert.ok(books.receivedCents > 0);
  assert.equal(books.spentCents, 4800);
  assert.equal(books.leftCents, books.receivedCents - 4800);
  assert.ok(books.owedCents >= 60000);
  assert.equal(books.lines.some((line) => line.name === "Shelf bins" && line.direction === "out"), true);
  assert.equal(books.lines.some((line) => line.name === "Avery Quinn" && line.direction === "in"), true);
});

test("received deposits count as In and come off Owed", () => {
  const shelf = demoShelf("2026-12-14");
  const books = ledger(shelf.jobs, demoExpenses("2026-12-14"));
  assert.equal(books.receivedCents, 210000);
  assert.equal(books.owedCents, 90000);
  assert.equal(books.lines.filter((line) => line.memo === "Deposit").length, 3);
});

test("tax time export lists paid jobs and expenses", () => {
  const shelf = demoShelf("2026-12-07");
  const csv = taxCsv(shelf.jobs, demoExpenses("2026-12-07"));
  assert.match(csv, /^Kind,Date,Name,Amount/);
  assert.match(csv, /Income,/);
  assert.match(csv, /Mileage|Expense/);
});
