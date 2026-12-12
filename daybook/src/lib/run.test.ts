import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import { ledger } from "./ledger.ts";
import { DEFAULT_SETTINGS, priceQuote, suggestMaterials, type QuoteInput } from "./pricing.ts";
import {
  RUN_PROMISE,
  addItem,
  billedCents,
  cleanRun,
  listCents,
  markApproved,
  markBought,
  markSent,
  runFromLines,
  runFromMaterials,
  runFromVisit,
  runMessage,
  runOf,
  runState,
  runStatus,
  setItemQty,
  setSpent,
  spentCents,
  returnedCents as returnedTotal,
  setBins,
  setReturned,
} from "./run.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

const pantry = { service: "reset" as const, spaceIds: ["pantry" as const], rooms: 1 };

function pantryInput(settings = DEFAULT_SETTINGS, ownedCreditCents = 0): QuoteInput {
  return {
    ...pantry,
    spaceIds: ["pantry"],
    condition: "typical",
    materials: suggestMaterials(pantry, settings),
    ownedCreditCents,
    town: "Franklin",
  };
}

test("the promise under the price is the one the run keeps", () => {
  const priced = priceQuote(pantryInput(), DEFAULT_SETTINGS);
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  assert.equal(priced.quote.spoken.some((line) => line.includes(RUN_PROMISE)), true);
});

test("a saved estimate carries its materials as a run that matches the quote", () => {
  const settings = { ...DEFAULT_SETTINGS, binMarkupBps: 1500, materialCosts: { ...DEFAULT_SETTINGS.materialCosts, "bin-medium": 1100 } };
  const book = openBook(memory());
  book.saveSettings(settings);
  const input = pantryInput(settings, 1000);
  const priced = priceQuote(input, settings);
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  const saved = book.saveJob({ clientName: "Sam Reyes", input });
  assert.equal("job" in saved, true);
  if (!("job" in saved)) return;
  const run = saved.job.run;
  assert.ok(run);
  if (!run) return;
  assert.deepEqual(
    run.items.map((item) => [item.id, item.qty, item.unitCostCents]),
    [
      ["bin-medium", 4, 1100],
      ["bin-large", 2, 1800],
      ["labels", 1, 600],
    ],
  );
  assert.equal(run.markupBps, 1500);
  assert.equal(run.ownedCreditCents, 1000);
  assert.equal(run.quotedCents, priced.quote.materialsCents);
  assert.equal(listCents(run), priced.quote.materialsCents);
  assert.equal(saved.job.materialsCents, priced.quote.materialsCents);
  assert.equal(saved.job.totalCents, priced.quote.totalCents);
  assert.equal(runState(run), "draft");
});

test("an older job reads its run back from the quote lines", () => {
  const settings = { ...DEFAULT_SETTINGS, binMarkupBps: 1000 };
  const priced = priceQuote(pantryInput(settings, 2000), settings);
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  const run = runOf({ lines: priced.quote.lines, materialsCents: priced.quote.materialsCents });
  assert.deepEqual(
    run.items.map((item) => [item.id, item.label, item.unit, item.qty, item.unitCostCents]),
    [
      ["bin-medium", "Medium open bin", "each", 4, 1200],
      ["bin-large", "Large open bin", "each", 2, 1800],
      ["labels", "Labels", "sheet", 1, 600],
    ],
  );
  assert.equal(run.markupBps, 1000);
  assert.equal(run.ownedCreditCents, 2000);
  assert.equal(listCents(run), priced.quote.materialsCents);
  assert.equal(runFromLines([], 0).items.length, 0);
});

test("an estimate with no materials can start the list from its rooms", () => {
  const run = runFromVisit(pantry, DEFAULT_SETTINGS, 0);
  assert.equal(run.items.length, 3);
  assert.equal(run.quotedCents, 0);
  assert.equal(listCents(run), 4800 + 3600 + 600);
  assert.equal(billedCents(run), 0);
});

test("she sends the list, the client says yes, and changing it asks again", () => {
  let run = runFromMaterials(suggestMaterials(pantry, DEFAULT_SETTINGS), 0, 0, 9000);
  assert.equal(runStatus(run, "Sam Reyes"), "Send Sam the list before you buy anything.");
  assert.equal(markApproved(run, "2026-12-07").approvedOn, null);
  run = markSent(run, "2026-12-07");
  assert.equal(runState(run), "sent");
  assert.equal(runStatus(run, "Sam Reyes"), "Sam has the list. Wait for a yes before you buy.");
  assert.equal(billedCents(setItemQty(run, 0, 3)), 9000);
  run = markApproved(setItemQty(run, 0, 3), "2026-12-07");
  assert.equal(run.approvedOn, null);
  run = markApproved(markSent(run, "2026-12-07"), "2026-12-08");
  assert.equal(runState(run), "approved");
  assert.equal(billedCents(run), 3600 + 3600 + 600);

  const fewer = setItemQty(run, 0, 2);
  assert.equal(fewer.items[0]?.qty, 2);
  assert.equal(fewer.sentOn, null);
  assert.equal(fewer.approvedOn, null);
  assert.equal(billedCents(fewer), 9000);
  assert.equal(setItemQty(run, 0, 3), run);
  assert.equal(setItemQty(run, 0, 0).items.length, 2);

  const more = addItem(run, "hooks", DEFAULT_SETTINGS);
  assert.equal(more.items.at(-1)?.id, "hooks");
  assert.equal(more.sentOn, null);
  assert.equal(addItem(run, "bin-medium", DEFAULT_SETTINGS).items[0]?.qty, 4);
  assert.equal(addItem(run, "not-a-thing", DEFAULT_SETTINGS), run);
});

test("the list text names every item, the total, and the promise", () => {
  const run = runFromMaterials(suggestMaterials(pantry, DEFAULT_SETTINGS), 1000, 0, 0);
  const text = runMessage(run, "Sam Reyes", "Neatly Nash", "Pantry");
  assert.match(text, /^Hi Sam, I said I'd send the list before I buy anything\. Here's what I'd pick up for the pantry:/);
  assert.match(text, /1\. Medium open bin, 4 — \$48/);
  assert.match(text, /3\. Labels, 1 sheet — \$6/);
  assert.match(text, /\$10 comes off for what you already own\./);
  assert.match(text, /About \$80 at cost\./);
  assert.match(text, /Reply yes and I'll pick them up\.\n— Neatly Nash$/);

  const marked = runMessage({ ...run, markupBps: 1500, ownedCreditCents: 0 }, "", "", "");
  assert.match(marked, /^Hi there,/);
  assert.doesNotMatch(marked, /— \$/);
  assert.doesNotMatch(marked, /at cost/);
});

test("what she actually spends becomes the job's materials, with her markup", () => {
  let run = runFromMaterials(suggestMaterials(pantry, DEFAULT_SETTINGS), 0, 1000, 9900);
  assert.equal(billedCents(run), 9900);
  run = markBought(run, 0, true);
  assert.equal(spentCents(run), 4800);
  run = setSpent(run, 0, 4312);
  assert.equal(spentCents(run), 4312);
  assert.equal(billedCents(run), 4312 + 431);
  assert.equal(runState(run), "buying");
  assert.equal(runStatus(run, "Sam"), "$43.12 spent so far. 2 left to buy.");
  assert.equal(setItemQty(run, 0, 9), run);
  run = markBought(markBought(run, 1, true), 2, true);
  assert.equal(runState(run), "bought");
  assert.equal(runStatus(run, "Sam"), "Everything is bought. $85.12 spent.");
  assert.equal(markBought(run, 0, false).items[0]?.spentCents, null);
});

test("saving the run moves the job's total and the books, and unbuying takes it back out", () => {
  const book = openBook(memory());
  const saved = book.saveJob({ clientName: "Sam Reyes", input: pantryInput() });
  assert.equal("job" in saved, true);
  if (!("job" in saved) || !saved.job.run) return;
  const job = saved.job;
  const run = saved.job.run;
  const quoted = job.totalCents;
  const bad = book.saveRun(job.id, { nope: true }, "2026-12-07");
  assert.ok(bad && "error" in bad);
  assert.equal(book.saveRun("not-an-id", run, "2026-12-07"), null);

  const bought = setSpent(markBought(markSent(run, "2026-12-07"), 0, true), 0, 4000);
  const first = book.saveRun(job.id, bought, "2026-12-08");
  assert.ok(first && "job" in first);
  if (!first || !("job" in first) || !first.job.run) return;
  assert.equal(first.job.materialsCents, 4000);
  assert.equal(first.job.totalCents, job.laborCents + 4000 + job.travelCents);
  assert.notEqual(first.job.totalCents, quoted);
  assert.ok(first.job.run.expenseId);
  const shelf = book.load();
  assert.equal(shelf.jobs[0]?.run?.sentOn, "2026-12-07");
  const out = shelf.expenses.find((item) => item.id === first.job.run?.expenseId);
  assert.deepEqual(out && { memo: out.memo, cents: out.cents, category: out.category, date: out.date }, {
    memo: "Materials, Sam Reyes",
    cents: 4000,
    category: "supplies",
    date: "2026-12-08",
  });
  assert.equal(ledger(shelf.jobs, shelf.expenses).spentCents, 4000);

  const more = book.saveRun(job.id, markBought(first.job.run, 1, true), "2026-12-09");
  assert.ok(more && "job" in more);
  if (!more || !("job" in more) || !more.job.run) return;
  assert.equal(more.job.materialsCents, 4000 + 3600);
  const again = book.load().expenses.filter((item) => item.memo === "Materials, Sam Reyes");
  assert.equal(again.length, 1);
  assert.equal(again[0]?.cents, 7600);
  assert.equal(again[0]?.date, "2026-12-08");

  const undone = book.saveRun(job.id, markBought(markBought(more.job.run, 0, false), 1, false), "2026-12-09");
  assert.ok(undone && "job" in undone);
  if (!undone || !("job" in undone)) return;
  assert.equal(undone.job.materialsCents, job.materialsCents);
  assert.equal(undone.job.totalCents, quoted);
  assert.equal(undone.job.run?.expenseId, null);
  assert.equal(book.load().expenses.length, 0);
});

test("pricing the same estimate again keeps a list she already sent", () => {
  const book = openBook(memory());
  const input = pantryInput();
  const first = book.saveJob({ clientName: "Sam Reyes", input });
  assert.equal("job" in first, true);
  if (!("job" in first) || !first.job.run) return;
  book.saveRun(first.job.id, markSent(first.job.run, "2026-12-07"), "2026-12-07");
  const same = book.saveJob({ clientName: "Sam Reyes", input, notes: "Gate code 4411" }, first.job.id);
  assert.equal("job" in same && same.job.run?.sentOn, "2026-12-07");
  const changed = book.saveJob(
    { clientName: "Sam Reyes", input: { ...input, materials: input.materials.slice(1) } },
    first.job.id,
  );
  assert.equal("job" in changed && changed.job.run?.sentOn, null);
});

test("a run read off the shelf drops what doesn't belong", () => {
  assert.equal(cleanRun(null), undefined);
  assert.equal(cleanRun({ items: "bins" }), undefined);
  const run = cleanRun({
    items: [
      { id: "bin-medium", label: "Medium open bin", unit: "each", qty: 4, unitCostCents: 1200, bought: true, spentCents: 4400 },
      { id: "labels", label: "Labels", qty: 0, unitCostCents: 600 },
      { label: "", qty: 2, unitCostCents: 100 },
      { label: "Hooks", qty: 2, unitCostCents: 300, bought: false, spentCents: 900 },
    ],
    ownedCreditCents: -5,
    markupBps: 90000,
    quotedCents: 7000,
    sentOn: "yesterday",
    approvedOn: "2026-12-07",
    expenseId: "nope",
  });
  assert.ok(run);
  if (!run) return;
  assert.equal(run.items.length, 2);
  assert.equal(run.items[0]?.spentCents, 4400);
  assert.equal(run.items[1]?.id, "custom");
  assert.equal(run.items[1]?.spentCents, null);
  assert.equal(run.ownedCreditCents, 0);
  assert.equal(run.markupBps, 5000);
  assert.equal(run.sentOn, null);
  assert.equal(run.approvedOn, null);
  assert.equal(run.expenseId, null);
});

test("returning what the job didn't use comes off what she spent and what the client pays", () => {
  const settings = { ...DEFAULT_SETTINGS, binMarkupBps: 0 };
  const start = runFromMaterials([{ id: "bin-medium", label: "Medium open bin", qty: 6, unitCostCents: 1200 }], 0, 0, 7200);
  const bought = markBought(start, 0, true);
  assert.equal(spentCents(bought), 7200);
  const back = setReturned(bought, 0, 2400);
  assert.equal(spentCents(back), 4800);
  assert.equal(returnedTotal(back), 2400);
  assert.equal(billedCents(back), 4800);
  assert.equal(setReturned(bought, 0, 999999).items[0]?.returnedCents, 7200);
  assert.equal(setReturned(start, 0, 100), start);
  assert.equal(cleanRun(back)?.items[0]?.returnedCents, 2400);
  assert.ok(settings);
});

test("the plan's bins set the list's counts until she starts buying", () => {
  const start = runFromMaterials([{ id: "bin-medium", label: "Medium open bin", qty: 2, unitCostCents: 1200 }], 0, 0, 2400);
  const planned = setBins(start, { "bin-medium": 5, "bin-large": 1 }, DEFAULT_SETTINGS);
  assert.equal(planned.items.find((item) => item.id === "bin-medium")?.qty, 5);
  assert.equal(planned.items.find((item) => item.id === "bin-large")?.qty, 1);
  const buying = markBought(planned, 0, true);
  assert.equal(setBins(buying, { "bin-medium": 1 }, DEFAULT_SETTINGS), buying);
});
