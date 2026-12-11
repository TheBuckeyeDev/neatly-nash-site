import assert from "node:assert/strict";
import test from "node:test";
import { bookTotals, extrasLine, invoicePrefix, owedCents, owedLine, priceLine, timeLine } from "./money.ts";
import { formatDays } from "./pricing.ts";
import { demoShelf } from "./sample.ts";

const jordan = {
  clientName: "Jordan Hale",
  status: "booked",
  laborCents: 105000,
  materialsCents: 9000,
  travelCents: 0,
  totalCents: 114000,
};

test("the price she quoted leads, with supplies as their own line", () => {
  assert.equal(priceLine(jordan), "$1,050 + about $90 supplies");
  assert.equal(extrasLine(jordan), "+ about $90 supplies");
  assert.equal(priceLine({ ...jordan, materialsCents: 0, totalCents: 105000 }), "$1,050");
  assert.equal(priceLine({ ...jordan, travelCents: 4000, totalCents: 118000 }), "$1,050 + about $90 supplies + $40 travel");
});

test("the deposit comes off what's owed", () => {
  const paidHalf = { ...jordan, materialsCents: 0, totalCents: 105000, depositOn: "2026-12-01" };
  assert.equal(owedCents(paidHalf), 52500);
  assert.equal(owedLine(paidHalf), "Jordan owes $525.");
  assert.equal(owedLine({ ...paidHalf, depositOn: null }), "Jordan owes $525.");
  assert.equal(owedLine({ ...paidHalf, paidOn: "2026-12-07" }), "Jordan is paid.");
  assert.equal(owedCents({ ...paidHalf, paidOn: "2026-12-07" }), 0);
});

test("booked, waiting, and due each mean one thing, and the sample book adds up the same everywhere", () => {
  const shelf = demoShelf("2026-12-07");
  const totals = bookTotals(shelf.jobs);
  assert.equal(totals.line, "$1,800 booked · $3,750 waiting");
  assert.equal(totals.bookedLabel, "Booked: 3 visits with a date.");
  assert.equal(totals.bookedCents, 180000);
  const owed = bookTotals([{ ...jordan, status: "done", depositOn: "2026-12-01" }]);
  assert.equal(owed.dueCents, 57000);
  assert.equal(owed.line, "$570 due");
  assert.equal(bookTotals([]).line, "Nothing open yet");
});

test("time is said one way, in her days", () => {
  assert.equal(formatDays(0.75), "¾ day");
  assert.equal(formatDays(1), "1 day");
  assert.equal(formatDays(1.75), "1¾ days");
  assert.equal(formatDays(2), "2 days");
  assert.equal(timeLine(1.75, 8), "about 14 hours, 1¾ of your days");
  assert.equal(timeLine(0.5, 8), "about 4 hours, ½ of your day");
});

test("invoice numbers carry her initials, or SL until she names the business", () => {
  assert.equal(invoicePrefix("Neatly Nash"), "NN");
  assert.equal(invoicePrefix("Tidy"), "TI");
  assert.equal(invoicePrefix(""), "SL");
  assert.equal(invoicePrefix("Sortlight"), "SL");
  assert.equal(invoicePrefix("Daybook"), "SL");
  assert.equal(invoicePrefix("Neatly OS"), "SL");
});
