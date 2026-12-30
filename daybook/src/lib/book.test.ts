import assert from "node:assert/strict";
import test from "node:test";
import { sealPassword } from "./auth.ts";
import { latestVisit, matchesJob, openBook } from "./book.ts";
import { DEFAULT_SETTINGS, priceQuote } from "./pricing.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
    removeItem: (key: string) => {
      saved.delete(key);
    },
  };
}

const input = {
  service: "reset" as const,
  spaceIds: ["pantry" as const],
  rooms: 1,
  condition: "typical" as const,
  materials: [] as [],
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
  assert.equal(saved.job.status, "estimate_drafted");
  const skipped = book.updateJob(saved.job.id, { status: "scheduled", scheduledOn: "2026-12-15" });
  assert.equal(skipped && "error" in skipped ? skipped.error : "", "Estimate drafted can't go straight to booked.");
  const sent = book.updateJob(saved.job.id, { sentAt: "2026-12-10T15:00:00.000Z" });
  assert.equal(sent && "job" in sent ? sent.job.status : "", "estimate_sent");
  const updated = book.updateJob(saved.job.id, { depositOn: "2026-12-11", scheduledOn: "2026-12-15" });
  assert.equal("job" in (updated ?? {}), true);
  if (!updated || !("job" in updated)) return;
  assert.equal(updated.job.status, "scheduled");
  assert.equal(updated.job.scheduledOn, "2026-12-15");
  assert.deepEqual(
    updated.job.transitions?.map((row) => row.state),
    ["estimate_drafted", "estimate_sent", "deposit_paid", "scheduled"],
  );
  assert.equal(updated.job.transitions?.every((row) => /^\d{4}-\d{2}-\d{2}T/.test(row.at)), true);
  const back = book.updateJob(saved.job.id, { status: "deposit_paid", scheduledOn: null });
  assert.equal(back && "job" in back ? back.job.status : "", "deposit_paid");
  assert.equal(back && "job" in back ? back.job.transitions?.at(-1)?.state : "", "deposit_paid");
  assert.equal(book.deleteJob(saved.job.id), true);
  assert.equal(book.load().jobs.length, 0);
});

test("saving the same quote again replaces it", () => {
  const book = openBook(memory());
  const first = book.saveJob({ clientName: "Sarah", input });
  assert.equal("job" in first, true);
  if (!("job" in first)) return;
  const second = book.saveJob({ clientName: "Sarah", input: { ...input, condition: "packed" } }, first.job.id);
  assert.equal("job" in second, true);
  if (!("job" in second)) return;
  assert.equal(second.job.id, first.job.id);
  assert.equal(second.job.laborCents, 105000);
  assert.equal(book.load().jobs.length, 1);
});

test("a finished job remembers how long it took", () => {
  const book = openBook(memory());
  const saved = book.saveJob({ clientName: "Sarah", input });
  assert.equal("job" in saved, true);
  if (!("job" in saved)) return;
  assert.equal(saved.job.laborDays, 1);
  book.updateJob(saved.job.id, { depositOn: "2026-12-01", scheduledOn: "2026-12-03" });
  const updated = book.updateJob(saved.job.id, { status: "done", actualDays: 1.5 });
  assert.equal("job" in (updated ?? {}), true);
  if (!updated || !("job" in updated)) return;
  assert.equal(updated.job.actualDays, 1.5);
  const copy = book.exportJson();
  const other = openBook(memory());
  const brought = other.importJson(copy);
  assert.equal("jobs" in brought, true);
  assert.equal(other.load().jobs[0]?.actualDays, 1.5);
});

test("the book finds a client by the room, and the next visit can start from the last one", () => {
  const book = openBook(memory());
  const sarah = book.saveJob({ clientName: "Sarah", input });
  const emma = book.saveJob({
    clientName: "Emma",
    input: { ...input, spaceIds: ["garage"], condition: "packed", town: "Nashville" },
  });
  assert.equal("job" in sarah && "job" in emma, true);
  if (!("job" in sarah) || !("job" in emma)) return;
  const jobs = book.load().jobs;
  assert.equal(jobs.filter((job) => matchesJob(job, "sarah pantry")).length, 1);
  assert.equal(jobs.filter((job) => matchesJob(job, "garage packed")).length, 1);
  assert.equal(latestVisit(jobs, "Sarah")?.id, sarah.job.id);
  assert.equal(latestVisit(jobs, "Sarah", sarah.job.id), null);
  assert.equal(latestVisit(jobs, "S"), null);
});

test("a day rate outside her range is refused", () => {
  const book = openBook(memory());
  const saved = book.saveSettings({ ...book.load().settings, dayRateCents: 100 });
  assert.equal("error" in saved, true);
});

test("connections stay with the book, and an older copy does not wipe them", () => {
  const book = openBook(memory());
  const saved = book.saveConnections({ payWith: "venmo", venmo: "@neatlynash", clientTool: "dubsado" });
  assert.equal("error" in saved, false);
  if ("error" in saved) return;
  assert.equal(saved.venmo, "neatlynash");
  assert.equal(saved.clientTool, "dubsado");
  book.saveJob({ clientName: "Sarah", input });
  assert.equal(book.load().connections.venmo, "neatlynash");

  const copy = JSON.parse(book.exportJson()) as { connections?: unknown };
  delete copy.connections;
  const other = openBook(memory());
  other.saveConnections({ payWith: "cash", cashTag: "neatly" });
  const brought = other.importJson(JSON.stringify(copy));
  assert.equal("jobs" in brought, true);
  assert.equal(other.load().connections.cashTag, "neatly");
  assert.equal(other.load().connections.payWith, "cash");
});

test("a quote creates the client, and a second quote for that name stays one person", () => {
  const book = openBook(memory());
  const first = book.saveJob({ clientName: "Sarah Chen", phone: "6155550100", input });
  assert.equal("job" in first, true);
  if (!("job" in first)) return;
  book.saveJob({ clientName: "sarah chen", input: { ...input, spaceIds: ["closet"] } });
  const shelf = book.load();
  assert.equal(shelf.clients.length, 1);
  assert.equal(shelf.clients[0]?.phone, "6155550100");
  assert.equal(shelf.jobs.every((job) => job.clientId === shelf.clients[0]?.id), true);

  const added = book.saveClient({ name: "Alex", town: "Brentwood", source: "instagram" });
  assert.equal("person" in added, true);
  if (!("person" in added)) return;
  assert.equal(added.person.source, "instagram");
  assert.equal(added.person.reached, false);
  const called = book.saveClient({ id: added.person.id, name: "Alex", reached: true });
  assert.equal("person" in called, true);
  if (!("person" in called)) return;
  assert.equal(called.person.reached, true);
  assert.equal(called.person.source, "instagram");
  assert.equal(book.load().clients.length, 2);

  const booked = book.updateJob(first.job.id, { depositOn: "2026-12-05", scheduledOn: "2026-12-08", onCalendar: true });
  assert.equal("job" in (booked ?? {}), true);
  if (!booked || !("job" in booked)) return;
  assert.equal(booked.job.onCalendar, true);
  const paid = book.updateJob(first.job.id, { status: "done", paidOn: "2026-12-09" });
  assert.equal("job" in (paid ?? {}), true);
  if (!paid || !("job" in paid)) return;
  assert.equal(paid.job.paidOn, "2026-12-09");
  assert.equal(paid.job.onCalendar, true);
  const blank = book.saveClient({ name: " " });
  assert.equal("error" in blank ? blank.error : "", "Add a name first.");
});

test("an older book with only jobs still opens the client", () => {
  const store = memory();
  store.setItem(
    "neatly-nash-daybook",
    JSON.stringify({
      settings: { ...DEFAULT_SETTINGS, businessName: "Neatly Nash" },
      jobs: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          clientName: "Jordan",
          phone: "6155550144",
          email: "",
          town: "Franklin",
          serviceName: "The Reset",
          status: "quoted",
          laborCents: 60000,
          materialsCents: 0,
          travelCents: 0,
          totalCents: 60000,
          spoken: ["The job is $600."],
          lines: [],
          calendarNote: null,
          scheduledOn: null,
          notes: "",
        },
      ],
    }),
  );
  const shelf = openBook(store).load();
  assert.equal(shelf.clients.length, 1);
  assert.equal(shelf.clients[0]?.name, "Jordan");
  assert.equal(shelf.clients[0]?.phone, "6155550144");
  assert.equal(shelf.jobs[0]?.status, "estimate_drafted");
});

test("a text, a call, and a review stay on the book", () => {
  const book = openBook(memory());
  const text = book.remember({ kind: "text", name: "Nina Cole", line: "Text to Nina Cole.", clientId: "nina" });
  assert.equal("item" in text, true);
  const call = book.remember({ kind: "call", name: "Luis Ortega", line: "Call with Luis Ortega." });
  assert.equal("item" in call, true);
  const review = book.remember({ kind: "review", name: "Ruth Nguyen", line: "The closet is easy to use." });
  assert.equal("item" in review, true);
  const feed = book.load().feed;
  assert.equal(feed[0]?.line, "The closet is easy to use.");
  assert.equal(feed.some((item) => item.kind === "text" && item.name === "Nina Cole"), true);
  assert.equal(feed.some((item) => item.kind === "call"), true);
  const bad = book.remember({ kind: "other", name: "Nina", line: "No." });
  assert.equal("error" in bad ? bad.error : "", "That isn't something Home tracks.");
});

test("a waiting text arrives, and a post is kept", () => {
  const book = openBook(memory());
  book.plantDemo("2026-12-07");
  const before = book.load();
  assert.equal(before.waiting.length, 2);
  assert.equal(before.messages.some((message) => message.body.includes("Thursday after school")), false);
  const delivered = book.deliver();
  assert.equal("message" in delivered, true);
  if (!("message" in delivered)) return;
  assert.match(delivered.message.body, /Thursday after school/);
  assert.equal(book.load().waiting.length, 1);
  const later = book.deliver();
  assert.equal("message" in later && later.message.body, "Thursday at 4 works if you're free.");
  assert.equal(book.load().waiting.length, 0);
  assert.equal(book.load().messages.some((message) => message.body.includes("Thursday after school")), true);
  assert.equal("error" in book.deliver(), true);
  const posted = book.markPosted("This week");
  assert.equal("posted" in posted, true);
  if (!("posted" in posted)) return;
  assert.deepEqual(posted.posted, ["This week"]);
  book.markPosted("This week");
  assert.deepEqual(book.load().posted, ["This week"]);
});

test("a broken book opens with the starter rates", () => {
  const store = memory();
  store.setItem("neatly-nash-daybook", "{");
  const book = openBook(store);
  assert.equal(book.load().settings.dayRateCents, DEFAULT_SETTINGS.dayRateCents);
  assert.equal(book.load().jobs.length, 0);
});

test("a new book has no business name, and the app's old name is not kept as hers", () => {
  const book = openBook(memory());
  assert.equal(book.load().settings.businessName, "");
  assert.equal(DEFAULT_SETTINGS.businessName, "");
  const blank = book.saveSettings({ ...DEFAULT_SETTINGS, businessName: "Sortlight", dayRateCents: 70000 });
  assert.equal("error" in blank, false);
  assert.equal(book.load().settings.businessName, "");
  assert.equal(book.load().settings.dayRateCents, 70000);
  book.saveSettings({ ...DEFAULT_SETTINGS, businessName: "Neatly OS" });
  assert.equal(book.load().settings.businessName, "");
  book.saveSettings({ ...DEFAULT_SETTINGS, businessName: "Daybook" });
  assert.equal(book.load().settings.businessName, "");
  book.saveSettings({ ...DEFAULT_SETTINGS, businessName: " Neatly Nash " });
  assert.equal(book.load().settings.businessName, "Neatly Nash");
});

test("turning color order on after the quote is saved reprices from the same quote", () => {
  const book = openBook(memory());
  const saved = book.saveJob({ clientName: "Sarah", input });
  assert.equal("job" in saved, true);
  if (!("job" in saved)) return;
  const before = saved.job.laborCents;
  const on = book.savePlan(saved.job.id, [{ spaceId: "pantry", groups: [], colorOrder: true }]);
  assert.equal(on !== null && "job" in on, true);
  if (!on || !("job" in on)) return;
  const again = priceQuote({ ...input, colorOrder: true }, book.load().settings);
  assert.equal(again.ok, true);
  if (!again.ok) return;
  assert.equal(on.job.laborCents, again.quote.laborCents);
  assert.ok(on.job.laborCents > before);
  assert.equal(on.job.visit?.colorOrder, true);
  assert.equal(on.job.lines.some((line) => line.label === "Color order"), true);
  const off = book.savePlan(saved.job.id, [{ spaceId: "pantry", groups: [] }]);
  assert.equal(off !== null && "job" in off && off.job.laborCents, before);
  assert.equal(off !== null && "job" in off && off.job.visit?.colorOrder, undefined);
});

test("wiping the book removes the organizer sign-in stored on this phone", async () => {
  const saved = memory();
  const book = openBook(saved);
  const opened = book.startOwn({
    businessName: "Tidy Nest",
    dayRateCents: 60000,
    username: "krista",
    ...(await sealPassword("tidy-nest-book")),
  });
  assert.equal("error" in opened, false);
  book.saveClient({ name: "Sam Reyes", phone: "615-555-0100", town: "Franklin" });
  assert.equal(book.load().crew.some((member) => member.username === "krista"), true);
  book.wipe();
  assert.equal(saved.getItem("neatly-nash-daybook"), null);
  assert.equal(book.load().signedIn, null);
  assert.equal(book.load().clients.length, 0);
  assert.equal(book.load().crew.some((member) => member.username === "krista"), false);
});

test("another phone opens the same book and keeps a client this phone does not have yet", async () => {
  const here = openBook(memory());
  here.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000, username: "krista", ...(await sealPassword("tidy-nest-book")) });
  const code = here.beginShare();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(here.beginShare(), code);
  here.saveClient({ name: "Sam Reyes", phone: "615-555-0100", town: "Franklin" });
  const there = openBook(memory());
  there.plantDemo("2026-12-07");
  const applied = there.applyRemote(here.exportJson());
  assert.equal("changed" in applied && applied.changed, true);
  assert.equal(there.load().shareCode, code);
  assert.equal(there.load().clients.some((person) => person.name === "Sam Reyes"), true);
  assert.equal(there.load().sample, false);
  const again = there.applyRemote(here.exportJson());
  assert.equal("changed" in again && again.changed, false);
});
