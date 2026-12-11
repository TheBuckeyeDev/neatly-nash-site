import assert from "node:assert/strict";
import test from "node:test";
import { invoiceDocument, invoiceNumber, numberInvoices } from "./invoice.ts";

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
      invoiceNo: 1001,
      visit: { spaceIds: ["pantry"] },
    },
    "Neatly Nash",
  );
  assert.equal(invoiceNumber(1001, "Neatly Nash"), "NN-1001");
  assert.equal(doc.number, "NN-1001");
  assert.equal(doc.business, "Neatly Nash");
  assert.equal(doc.billTo, "Maya Ellis");
  assert.equal(doc.room, "Pantry");
  assert.equal(doc.total, "$600");
  assert.equal(doc.due, "Dec 9");
  assert.equal(doc.paid, false);
  assert.match(doc.text, /invoice NN-1001/);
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
  assert.equal(invoiceDocument(job, "Neatly OS").business, "");
  assert.doesNotMatch(JSON.stringify(invoiceDocument(job, "")), /Sortlight/);
  assert.doesNotMatch(JSON.stringify(invoiceDocument(job, "Neatly OS")), /Neatly OS/);
  assert.match(invoiceDocument(job, "").number, /^SL-/);
});

test("the deposit comes off what the invoice asks for", () => {
  const doc = invoiceDocument(
    {
      id: "b2222222-2222-4222-8222-222222222202",
      clientName: "Jordan Hale",
      town: "Nashville",
      serviceName: "A few rooms",
      laborCents: 105000,
      materialsCents: 0,
      travelCents: 0,
      totalCents: 105000,
      scheduledOn: "2026-12-07",
      depositOn: "2026-12-01",
      invoiceNo: 1002,
    },
    "Neatly Nash",
  );
  assert.equal(doc.total, "$525");
  assert.equal(doc.lines.at(-1)?.label, "Deposit in");
});

test("two jobs never share a number, and a deleted job's number is never handed out again", () => {
  const jobs: { id: string; status: string; scheduledOn: string | null; invoiceNo?: number | null }[] = [
    { id: "a1111111-1111-4111-8111-111111111101", status: "booked", scheduledOn: "2026-12-09" },
    { id: "f1111111-1111-4111-8111-111111111101", status: "booked", scheduledOn: "2026-12-16" },
    { id: "b2222222-2222-4222-8222-222222222202", status: "quoted", scheduledOn: null },
  ];
  const first = numberInvoices(jobs, 0);
  const numbers = first.jobs.map((job) => job.invoiceNo);
  assert.deepEqual(numbers, [1001, 1002, undefined]);
  const kept = first.jobs.filter((job) => job.invoiceNo !== 1002);
  const again = numberInvoices(
    [
      ...kept,
      { id: "c3333333-3333-4333-8333-333333333301", status: "booked", scheduledOn: "2026-12-20" },
      { id: "d4444444-4444-4444-8444-444444444401", status: "done", scheduledOn: "2026-12-01" },
    ],
    first.seq,
  );
  assert.equal(again.jobs.find((job) => job.id.startsWith("c"))?.invoiceNo, 1003);
  assert.equal(again.jobs.find((job) => job.status === "done")?.invoiceNo, undefined);
});
