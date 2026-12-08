// The product run. The estimate's materials become the list she shops from.
// She sends the list before she buys anything. Once she buys, what she spent is the job's materials.

import {
  MATERIALS,
  formatMoney,
  materialUnitCost,
  suggestMaterials,
  type MaterialLine,
  type QuoteLine,
  type ServiceId,
  type Settings,
  type SpaceId,
} from "./pricing";

export const RUN_PROMISE = "I'll send the list before I buy anything.";

export type RunItem = {
  id: string;
  label: string;
  unit: string;
  qty: number;
  unitCostCents: number;
  bought: boolean;
  /** What the receipt said, at her cost. Null until she enters it, then the estimate stands in. */
  spentCents: number | null;
  /** What came back from returning what the job didn't use, at her cost. */
  returnedCents?: number;
};

export type ProductRun = {
  items: RunItem[];
  ownedCreditCents: number;
  /** Her markup when the estimate was saved, so the run does not move when rates change. */
  markupBps: number;
  /** Materials on the saved estimate, what the client was told before the run. */
  quotedCents: number;
  sentOn: string | null;
  approvedOn: string | null;
  expenseId: string | null;
};

export type RunState = "empty" | "draft" | "sent" | "approved" | "buying" | "bought";

const MAX_ITEMS = 24;
const ID = /^[0-9a-f-]{36}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function runFromMaterials(
  materials: readonly MaterialLine[],
  ownedCreditCents: number,
  markupBps: number,
  quotedCents: number,
): ProductRun {
  const items = materials
    .filter((line) => line.qty > 0 && line.label.trim() !== "")
    .slice(0, MAX_ITEMS)
    .map((line) => ({
      id: line.id,
      label: line.label.trim().slice(0, 80),
      unit: unitOf(line.id),
      qty: line.qty,
      unitCostCents: line.unitCostCents,
      bought: false,
      spentCents: null,
    }));
  return {
    items,
    ownedCreditCents: Math.max(0, Math.round(ownedCreditCents) || 0),
    markupBps: Math.max(0, Math.round(markupBps) || 0),
    quotedCents: Math.max(0, Math.round(quotedCents) || 0),
    sentOn: null,
    approvedOn: null,
    expenseId: null,
  };
}

/** A job saved before the run existed still has its material lines in the quote. Read them back. */
export function runFromLines(lines: readonly QuoteLine[], quotedCents: number): ProductRun {
  const materials: MaterialLine[] = [];
  let markupBps = 0;
  let credit = 0;
  for (const line of lines) {
    if (line.label === "Materials") {
      const markup = line.detail.match(/includes ([\d.]+)% markup/);
      if (markup) markupBps = Math.round(Number(markup[1]) * 100);
      const owned = line.detail.match(/(\$[\d,]+(?:\.\d{2})?) credit/);
      if (owned) credit = parseMoney(owned[1]);
      continue;
    }
    const item = line.detail.match(/^(\d+)(?: (.+?))? at (\$[\d,]+(?:\.\d{2})?)$/);
    if (!item) continue;
    const catalog = MATERIALS.find((entry) => entry.name === line.label);
    materials.push({
      id: catalog?.id ?? "custom",
      label: line.label,
      qty: Number(item[1]),
      unitCostCents: parseMoney(item[3]),
    });
  }
  return runFromMaterials(materials, credit, markupBps, quotedCents);
}

/** When the estimate listed nothing, start from what the rooms usually take, at her costs. */
export function runFromVisit(
  visit: { service: ServiceId; spaceIds: SpaceId[]; rooms: number },
  settings: Settings,
  quotedCents: number,
): ProductRun {
  return runFromMaterials(suggestMaterials(visit, settings), 0, settings.binMarkupBps, quotedCents);
}

export function runOf(job: { run?: ProductRun; lines: readonly QuoteLine[]; materialsCents: number }): ProductRun {
  return job.run ?? runFromLines(job.lines, job.materialsCents);
}

export function itemCost(item: RunItem): number {
  return item.qty * item.unitCostCents;
}

export function itemSpent(item: RunItem): number {
  if (!item.bought) return 0;
  return Math.max(0, (item.spentCents ?? itemCost(item)) - (item.returnedCents ?? 0));
}

/** What she paid before any return, for the receipt line. */
export function itemPaid(item: RunItem): number {
  if (!item.bought) return 0;
  return item.spentCents ?? itemCost(item);
}

/** She returned what the job didn't use. The refund comes off what the client pays for materials. */
export function setReturned(run: ProductRun, index: number, cents: number): ProductRun {
  const item = run.items[index];
  if (!item || !item.bought || !Number.isInteger(cents) || cents < 0) return run;
  const returned = Math.min(cents, item.spentCents ?? itemCost(item));
  return {
    ...run,
    items: run.items.map((line, i) => {
      if (i !== index) return line;
      const next: RunItem = { ...line, returnedCents: returned };
      if (returned === 0) delete next.returnedCents;
      return next;
    }),
  };
}

export function returnedCents(run: ProductRun): number {
  return run.items.reduce((sum, item) => sum + (item.bought ? Math.min(item.returnedCents ?? 0, itemPaid(item)) : 0), 0);
}

/** Bin counts from the plan, written onto a list she hasn't bought from yet. */
export function setBins(run: ProductRun, counts: Record<string, number>, settings: Settings): ProductRun {
  if (run.items.some((item) => item.bought)) return run;
  let next = run;
  for (const [id, qty] of Object.entries(counts)) {
    const index = next.items.findIndex((item) => item.id === id);
    if (index >= 0) next = setItemQty(next, index, qty);
    else if (qty > 0) {
      next = addItem(next, id, settings);
      const added = next.items.findIndex((item) => item.id === id);
      if (added >= 0) next = setItemQty(next, added, qty);
    }
  }
  return next;
}

function withMarkup(cents: number, bps: number): number {
  return cents + Math.round((cents * bps) / 10000);
}

/** What the list comes to for the client, before anything is bought. Same math as the quote. */
export function listCents(run: ProductRun): number {
  const cost = run.items.reduce((sum, item) => sum + itemCost(item), 0);
  return Math.max(0, withMarkup(cost, run.markupBps) - run.ownedCreditCents);
}

export function spentCents(run: ProductRun): number {
  return run.items.reduce((sum, item) => sum + itemSpent(item), 0);
}

/** The job's materials: the estimate, then the list the client said yes to, then what she actually spent, with her markup. */
export function billedCents(run: ProductRun): number {
  if (!run.items.some((item) => item.bought)) return run.approvedOn ? listCents(run) : run.quotedCents;
  return Math.max(0, withMarkup(spentCents(run), run.markupBps) - run.ownedCreditCents);
}

export function runState(run: ProductRun): RunState {
  if (run.items.length === 0) return "empty";
  const bought = run.items.filter((item) => item.bought).length;
  if (bought === run.items.length) return "bought";
  if (bought > 0) return "buying";
  if (run.approvedOn) return "approved";
  if (run.sentOn) return "sent";
  return "draft";
}

/** One sentence for where the run stands. Money is a sentence, not a badge. */
export function runStatus(run: ProductRun, clientName: string): string {
  const first = firstName(clientName) || "The client";
  const state = runState(run);
  if (state === "empty") return "Start the list and the products show up here.";
  if (state === "draft") return `Send ${firstName(clientName) || "them"} the list before you buy anything.`;
  if (state === "sent") return `${first} has the list. Wait for a yes before you buy.`;
  if (state === "approved") return `${first} said yes. You can buy.`;
  const left = run.items.filter((item) => !item.bought).length;
  const spent = formatMoney(spentCents(run));
  if (state === "buying") return `${spent} spent so far. ${left} left to buy.`;
  return `Everything is bought. ${spent} spent.`;
}

/** The text she sends before she buys. Quantities always, prices per line only when they're at cost. */
export function runMessage(run: ProductRun, clientName: string, businessName: string, room: string): string {
  const first = firstName(clientName) || "there";
  const where = room.trim() ? ` for the ${room.trim().toLowerCase()}` : "";
  const atCost = run.markupBps === 0;
  const lines = [`Hi ${first}, I said I'd send the list before I buy anything. Here's what I'd pick up${where}:`];
  run.items.forEach((item, index) => {
    const count = item.unit === "each" || item.unit === "" ? `${item.qty}` : `${item.qty} ${plural(item.unit, item.qty)}`;
    const price = atCost ? ` — ${formatMoney(itemCost(item))}` : "";
    lines.push(`${index + 1}. ${item.label}, ${count}${price}`);
  });
  if (run.ownedCreditCents > 0) lines.push(`${formatMoney(run.ownedCreditCents)} comes off for what you already own.`);
  lines.push(`About ${formatMoney(listCents(run))}${atCost ? " at cost" : ""}. I'll bill what the receipts say.`);
  lines.push("Reply yes and I'll pick them up.");
  const business = businessName.trim();
  if (business) lines.push(`— ${business}`);
  return lines.join("\n");
}

function changedList(run: ProductRun, items: RunItem[]): ProductRun {
  return { ...run, items, sentOn: null, approvedOn: null };
}

/** Changing what's on the list after she sent it means the yes no longer covers it. */
export function setItemQty(run: ProductRun, index: number, qty: number): ProductRun {
  const item = run.items[index];
  if (!item || item.bought) return run;
  const next = Math.min(99, Math.max(0, Math.round(qty)));
  if (next === item.qty) return run;
  if (next === 0) return changedList(run, run.items.filter((_, i) => i !== index));
  return changedList(run, run.items.map((line, i) => (i === index ? { ...line, qty: next } : line)));
}

export function addItem(run: ProductRun, materialId: string, settings: Settings): ProductRun {
  const catalog = MATERIALS.find((item) => item.id === materialId);
  if (!catalog || run.items.length >= MAX_ITEMS) return run;
  const existing = run.items.findIndex((item) => item.id === materialId && !item.bought);
  if (existing >= 0) return setItemQty(run, existing, run.items[existing].qty + 1);
  return changedList(run, [
    ...run.items,
    {
      id: catalog.id,
      label: catalog.name,
      unit: catalog.unit,
      qty: 1,
      unitCostCents: materialUnitCost(settings, catalog.id),
      bought: false,
      spentCents: null,
    },
  ]);
}

export function markBought(run: ProductRun, index: number, bought: boolean): ProductRun {
  const item = run.items[index];
  if (!item) return run;
  return {
    ...run,
    items: run.items.map((line, i) => (i === index ? { ...line, bought, spentCents: bought ? line.spentCents : null } : line)),
  };
}

export function setSpent(run: ProductRun, index: number, cents: number | null): ProductRun {
  const item = run.items[index];
  if (!item || !item.bought) return run;
  const spent = cents === null || !Number.isFinite(cents) ? null : Math.min(100000 * 99, Math.max(0, Math.round(cents)));
  return { ...run, items: run.items.map((line, i) => (i === index ? { ...line, spentCents: spent } : line)) };
}

export function markSent(run: ProductRun, today: string): ProductRun {
  if (run.items.length === 0 || !DAY.test(today)) return run;
  return { ...run, sentOn: today };
}

export function markApproved(run: ProductRun, today: string): ProductRun {
  if (!run.sentOn || !DAY.test(today)) return run;
  return { ...run, approvedOn: today };
}

export function cleanRun(value: unknown): ProductRun | undefined {
  if (!value || typeof value !== "object") return undefined;
  const body = value as Record<string, unknown>;
  if (!Array.isArray(body.items)) return undefined;
  const items: RunItem[] = [];
  for (const raw of body.items.slice(0, MAX_ITEMS)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const label = typeof item.label === "string" ? item.label.trim().slice(0, 80) : "";
    const qty = Number(item.qty);
    const unitCostCents = Number(item.unitCostCents);
    if (label === "" || !Number.isInteger(qty) || qty < 1 || qty > 99) continue;
    if (!Number.isInteger(unitCostCents) || unitCostCents < 0 || unitCostCents > 100000) continue;
    const bought = item.bought === true;
    const spent = Number(item.spentCents);
    items.push({
      id: typeof item.id === "string" && item.id.trim() !== "" ? item.id.trim().slice(0, 40) : "custom",
      label,
      unit: typeof item.unit === "string" ? item.unit.trim().slice(0, 20) : "",
      qty,
      unitCostCents,
      bought,
      spentCents:
        bought && item.spentCents !== null && Number.isInteger(spent) && spent >= 0 && spent <= 100000 * 99 ? spent : null,
    });
    const returned = Number(item.returnedCents);
    const last = items[items.length - 1];
    if (last && bought && Number.isInteger(returned) && returned > 0 && returned <= 100000 * 99) last.returnedCents = returned;
  }
  const sentOn = typeof body.sentOn === "string" && DAY.test(body.sentOn) ? body.sentOn : null;
  return {
    items,
    ownedCreditCents: wholeAtLeastZero(body.ownedCreditCents, 100000 * 99),
    markupBps: wholeAtLeastZero(body.markupBps, 5000),
    quotedCents: wholeAtLeastZero(body.quotedCents, 100000 * 99),
    sentOn,
    approvedOn: sentOn && typeof body.approvedOn === "string" && DAY.test(body.approvedOn) ? body.approvedOn : null,
    expenseId: typeof body.expenseId === "string" && ID.test(body.expenseId) ? body.expenseId : null,
  };
}

function wholeAtLeastZero(value: unknown, max: number): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) return 0;
  return Math.min(max, number);
}

function unitOf(id: string): string {
  return MATERIALS.find((item) => item.id === id)?.unit ?? "each";
}

function parseMoney(value: string): number {
  return Math.round(Number(value.replace(/[$,]/g, "")) * 100);
}

function plural(unit: string, qty: number): string {
  if (qty === 1) return unit;
  if (unit.startsWith("pack of ")) return unit.replace(/^pack/, "packs");
  if (unit === "each") return unit;
  if (unit === "shelf") return "shelves";
  return `${unit}s`;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
