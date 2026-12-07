import assert from "node:assert/strict";
import test from "node:test";
import { invoiceDocument, invoiceNumber } from "./invoice.ts";

test("an invoice has a number, the lines, and the words to send", () => {
  const doc = invoiceDocument(
    {
      id: "a1111111-1111-4111-8111-111111111101",
      clientName: "Maya Ellis",
      town: "Franklin",
      serviceName: "A few rooms",
      laborCents: 60000,
      materialsCents: 0,
      travelCents: 0,
      totalCents: 60000,
      scheduledOn: "2026-12-09",
      paidOn: null,
      visit: { spaceIds: ["pantry"] },
    },
    "Neatly Nash",
  );
  assert.equal(invoiceNumber("a1111111-1111-4111-8111-111111111101"), "DB-1101");
  assert.equal(doc.number, "DB-1101");
  assert.equal(doc.business, "Neatly Nash");
  assert.equal(doc.billTo, "Maya Ellis");
  assert.equal(doc.room, "Pantry");
  assert.equal(doc.total, "$600");
  assert.equal(doc.due, "Dec 9");
  assert.equal(doc.paid, false);
  assert.match(doc.text, /invoice DB-1101/);
  assert.match(doc.text, /\$600/);
});

test("an invoice never carries the app's name in place of hers", () => {
  const job = {
    id: "a1111111-1111-4111-8111-111111111101",
    clientName: "Maya Ellis",
    town: "Franklin",
    serviceName: "A few rooms",
    laborCents: 60000,
    materialsCents: 0,
    travelCents: 0,
    totalCents: 60000,
    scheduledOn: "2026-12-09",
  };
  assert.equal(invoiceDocument(job, "").business, "");
  assert.equal(invoiceDocument(job, "Sortlight").business, "");
  assert.doesNotMatch(JSON.stringify(invoiceDocument(job, "")), /Sortlight/);
});
