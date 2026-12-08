import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import { assignedTo, CREW_HELPER, CREW_OWNER, helperVisits, passcodeMatches, shortName, visitText, workflow } from "./crew.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

test("the crew can pass a visit from one person to the other", () => {
  const book = openBook(memory());
  const shelf = book.plantDemo("2026-12-07");
  assert.equal(shelf.messages.some((message) => message.body.includes("Thursday after school")), false);
  const arrived = book.deliver();
  assert.equal("message" in arrived && arrived.message.body, "Thursday after school is best.");
  const before = workflow(book.load().jobs, book.load().crew);
  const riley = before.people.find((person) => person.name === "Riley Green");
  const maya = book.load().jobs.find((job) => job.clientName === "Maya Ellis");
  assert.ok(riley && riley.open >= 1);
  assert.equal(maya?.assigneeId, riley?.id);
  const passed = book.updateJob(maya?.id ?? "", { assigneeId: CREW_OWNER });
  assert.ok(passed && "job" in passed);
  const after = workflow(book.load().jobs, book.load().crew);
  assert.equal(after.stages.find((stage) => stage.id === "booked")?.rows.some((row) => row.name === "Maya Ellis" && row.assigneeId === CREW_OWNER), true);
  assert.ok((after.people.find((person) => person.role === "owner")?.open ?? 0) > 0);
});

test("a second person signs in to their own work, and a new client is still there when the book is opened again", () => {
  const store = memory();
  const book = openBook(store);
  book.plantDemo("2026-12-07");
  book.signIn(CREW_HELPER);
  const saved = book.saveClient({ name: "Nina Cole", phone: "615-555-0101", town: "Franklin" });
  assert.ok("person" in saved);
  const againBook = openBook(store);
  againBook.plantDemo("2026-12-07");
  const again = againBook.load();
  assert.equal(again.signedIn, CREW_HELPER);
  assert.equal(again.clients.some((person) => person.name === "Nina Cole"), true);
  const riley = again.jobs.filter((job) => assignedTo(job, again.crew) === CREW_HELPER).map((job) => job.clientName);
  const owner = again.jobs.filter((job) => assignedTo(job, again.crew) === CREW_OWNER).map((job) => job.clientName);
  assert.equal(riley.includes("Maya Ellis"), true);
  assert.equal(riley.includes("Jordan Hale"), false);
  assert.equal(owner.includes("Jordan Hale"), true);
  const open = workflow(again.jobs, again.crew);
  assert.ok(open.openCents > 0);
  assert.equal(open.people.length, 2);
});

test("she adds a helper by name and phone, up to the crew limit", () => {
  const book = openBook(memory());
  book.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000 });
  assert.deepEqual(book.addHelper({ name: " " }), { error: "Add their name." });
  assert.deepEqual(book.addHelper({ name: "Jo", phone: "12" }), { error: "That phone number looks short." });
  const added = book.addHelper({ name: "Jo Park", phone: "615-555-0199" });
  assert.equal("member" in added && added.member.role, "helper");
  assert.equal("member" in added && added.member.phone, "615-555-0199");
  assert.deepEqual(book.addHelper({ name: "jo park" }), { error: "Jo Park is already on the crew." });
  for (let index = 0; index < 6; index += 1) book.addHelper({ name: `Helper ${index}` });
  assert.equal(book.load().crew.length, 8);
  assert.deepEqual(book.addHelper({ name: "One more" }), { error: "The book holds 8 people." });
  assert.equal(book.load().crew.find((member) => member.name === "Jo Park")?.phone, "615-555-0199");
});

test("a helper's visits carry no price, phone, or last name, and the text says only what the visit needs", () => {
  const book = openBook(memory());
  book.plantDemo("2026-12-07");
  const shelf = book.load();
  const helper = shelf.crew.find((member) => member.role === "helper");
  assert.ok(helper);
  const job = shelf.jobs.find((item) => item.status === "booked");
  assert.ok(job);
  book.updateJob(job.id, { assigneeId: helper.id, notes: "Gate code 4411. Quoted $1,200." });
  const after = book.load();
  const visits = helperVisits(
    after.jobs.map((item) => ({
      ...item,
      rooms: ["Pantry"],
      checklist: item.id === job.id ? [{ spaceId: "pantry", done: ["edit", "sort"] }] : undefined,
    })),
    after.crew,
    helper.id,
  );
  const visit = visits.find((item) => item.id === job.id);
  assert.ok(visit);
  const shown = JSON.stringify(visit);
  assert.equal(shown.includes("$"), false);
  assert.equal(shown.includes(job.phone), false);
  assert.equal(shown.includes(job.clientName), job.clientName.split(" ").length < 2);
  assert.equal(visit.notes, "Gate code 4411. Quoted .");
  assert.equal(visit.steps.find((step) => step.name === "Edit")?.done, true);
  assert.equal(visit.steps.find((step) => step.name === "Contain")?.done, false);
  assert.equal(visit.steps.some((step) => step.space === "Pantry"), true);
  assert.equal(helperVisits(after.jobs, after.crew, CREW_OWNER).some((item) => item.id === job.id), false);

  const text = visitText(helper, visit, "Thu, Dec 10, 9 AM", "Tidy Nest");
  assert.equal(text.startsWith(`Hi ${helper.name.split(" ")[0]}, you have a visit for Tidy Nest: ${shortName(job.clientName)}`), true);
  assert.match(text, /Pantry\./);
  assert.match(text, /Open Neatly OS to see it and mark it done/);
  assert.doesNotMatch(text, /Sortlight/);
  assert.equal(/\$|\d{3}-\d{4}/.test(text), false);
});

test("a sign-in code is four numbers, and a name without one still opens on a tap", () => {
  const store = memory();
  const book = openBook(store);
  book.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000, code: "2468" });
  const owner = book.load().crew.find((member) => member.role === "owner");
  assert.ok(owner);
  assert.equal(passcodeMatches(owner, "2468"), true);
  assert.equal(passcodeMatches(owner, "0000"), false);
  assert.equal(passcodeMatches({}, ""), true);
  assert.deepEqual(book.addHelper({ name: "Jo Park", code: "12" }), { error: "Use 4 numbers for the code." });
  const added = book.addHelper({ name: "Jo Park", phone: "615-555-0199", code: "1357" });
  assert.equal("member" in added && added.member.passcode, "1357");
  const stored = openBook(store).load().crew.find((member) => member.name === "Jo Park");
  assert.equal(stored?.passcode, "1357");
  assert.equal(visitText({ name: "Jo Park" }, { client: "Sam R.", town: "Franklin", rooms: ["Pantry"] }, "Thu").includes("1357"), false);
});

test("short names keep the first name and an initial", () => {
  assert.equal(shortName("Sam Reyes"), "Sam R.");
  assert.equal(shortName("  Mary Ann  de la Cruz "), "Mary C.");
  assert.equal(shortName("Cher"), "Cher");
});
