import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, memberHasLogin, sealPassword } from "./auth.ts";
import { openBook } from "./book.ts";
import { assignedTo, CREW_HELPER, CREW_OWNER, helperVisits, shortName, stripShelfSecrets, visitText, workflow } from "./crew.ts";

async function seat(username: string, password = "visit-only") {
  return { username, ...(await sealPassword(password)) };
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

test("she adds a helper by name and phone, up to the crew limit", async () => {
  const book = openBook(memory());
  book.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000, ...(await seat("krista", "tidy-nest-book")) });
  assert.deepEqual(book.addHelper({ name: " " }), { error: "Add their name." });
  assert.deepEqual(book.addHelper({ name: "Jo", phone: "12" }), { error: "That phone number looks short." });
  const added = book.addHelper({ name: "Jo Park", phone: "615-555-0199", ...(await seat("jopark")) });
  assert.equal("member" in added && added.member.role, "helper");
  assert.equal("member" in added && added.member.phone, "615-555-0199");
  assert.equal("member" in added && added.member.username, "jopark");
  assert.deepEqual(book.addHelper({ name: "jo park" }), { error: "Jo Park is already on the crew." });
  for (let index = 0; index < 6; index += 1) book.addHelper({ name: `Helper ${index}`, ...(await seat(`helper${index}`)) });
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
  const job = shelf.jobs.find((item) => item.status === "scheduled");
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

test("the organizer signs in with a username and password, and a helper does not see a price", async () => {
  const store = memory();
  const book = openBook(store);
  const ownerSeal = await sealPassword("tidy-nest-book");
  const opened = book.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000, username: "Krista", ...ownerSeal });
  assert.ok(!("error" in opened));
  assert.equal(opened.jobs.length, 0);
  assert.equal(opened.crew[0]?.username, "krista");
  assert.equal(JSON.stringify(opened).includes("tidy-nest-book"), false);
  book.signIn(null);
  assert.equal(book.saltFor("nobody"), "00000000000000000000000000000000");
  assert.equal("error" in book.signInWith("krista", "a".repeat(64)), true);
  const back = book.signInWith("Krista", ownerSeal.passwordHash);
  assert.ok(!("error" in back));
  assert.equal(back.signedIn, CREW_OWNER);
  const helperSeal = await sealPassword("visit-only");
  const added = book.addHelper({ name: "Jo Park", phone: "615-555-0199", username: "jopark", ...helperSeal });
  assert.equal("member" in added && added.member.passwordHash, helperSeal.passwordHash);
  const asHelper = book.signInWith("jopark", helperSeal.passwordHash);
  assert.ok(!("error" in asHelper));
  assert.notEqual(asHelper.signedIn, CREW_OWNER);
  const stored = openBook(store).load();
  assert.equal(stored.signedIn, added && "member" in added ? added.member.id : "");
  assert.equal(JSON.stringify(stored).includes("visit-only"), false);
  const visits = helperVisits(
    [{ id: "job", clientName: "Sam Reyes", town: "Franklin", status: "booked", scheduledOn: "2026-12-10", notes: "Quoted $1,200.", assigneeId: stored.signedIn, totalCents: 120000 } as never],
    stored.crew,
    stored.signedIn ?? "",
  );
  assert.equal(JSON.stringify(visits).includes("$"), false);
  assert.equal(JSON.stringify(visits).includes("120000"), false);
});

test("the sample book can get a phone lock, and her own sign-in replaces it", async () => {
  const book = openBook(memory());
  const planted = book.ensureDemo("2026-12-07");
  assert.equal(planted.sample, true);
  assert.equal(planted.signedIn, null);
  assert.ok(planted.jobs.length > 0);
  const owner = planted.crew.find((member) => member.role === "owner");
  assert.equal(memberHasLogin(owner), false);
  assert.equal(book.ensureDemo("2026-12-08").clients.length, planted.clients.length);

  const login = await sealPassword("sample-lock-pass");
  const loginSet = book.setOrganizerLogin({ username: "organizer", ...login });
  assert.ok(!("error" in loginSet));
  const hash = await hashPassword("sample-lock-pass", book.saltFor("organizer"));
  const signed = book.signInWith("organizer", hash);
  assert.ok(!("error" in signed));
  assert.equal(signed.signedIn, CREW_OWNER);
  assert.equal("error" in book.signInWith("organizer", "a".repeat(64)), true);

  const helperSeal = await sealPassword("visit-only");
  const added = book.addHelper({ name: "Jo Park", phone: "615-555-0199", username: "jopark", ...helperSeal });
  assert.ok("member" in added);
  const asHelper = book.signInWith("jopark", helperSeal.passwordHash);
  assert.ok(!("error" in asHelper));
  assert.notEqual(asHelper.signedIn, CREW_OWNER);
  const visit = asHelper.jobs.find((job) => job.status === "scheduled");
  assert.ok(visit);
  book.updateJob(visit.id, { assigneeId: asHelper.signedIn, notes: "Gate code 4411. Quoted $1,200." });
  const after = book.load();
  const visits = helperVisits(after.jobs, after.crew, after.signedIn ?? "");
  assert.equal(visits.length, 1);
  assert.equal(visits[0]?.notes.includes("$"), false);
  assert.equal(visits[0]?.notes.includes("1,200"), false);
  assert.equal("totalCents" in (visits[0] ?? {}), false);

  book.signIn(null);
  const hers = await sealPassword("tidy-nest-book");
  const own = book.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000, username: "Krista", ...hers });
  assert.ok(!("error" in own));
  assert.equal(own.sample, false);
  assert.equal(own.jobs.length, 0);
  assert.equal(own.crew[0]?.username, "krista");
  book.signIn(null);
  assert.equal("error" in book.signInWith("organizer", hash), true);
  const back = book.signInWith("Krista", hers.passwordHash);
  assert.ok(!("error" in back));
  assert.equal(back.signedIn, CREW_OWNER);
  assert.equal(book.ensureDemo("2026-12-09").crew[0]?.username, "krista");
});

test("a shared or backed-up shelf drops password salts, hashes, and passcodes", async () => {
  const book = openBook(memory());
  const sealed = await sealPassword("tidy-nest-book");
  book.startOwn({ businessName: "Tidy Nest", dayRateCents: 60000, username: "krista", ...sealed });
  assert.ok(!("error" in book.setPasscode(CREW_OWNER, "4411")));
  const raw = book.exportJson();
  assert.equal(raw.includes(sealed.passwordSalt), false);
  assert.equal(raw.includes(sealed.passwordHash), false);
  assert.equal(raw.includes("4411"), false);
  assert.equal(raw.includes("krista"), true);
  const stripped = stripShelfSecrets(
    JSON.stringify({
      crew: [{ id: CREW_OWNER, name: "You", role: "owner", username: "krista", passwordSalt: sealed.passwordSalt, passwordHash: sealed.passwordHash, passcode: "4411" }],
    }),
  );
  assert.equal(stripped.includes(sealed.passwordSalt), false);
  assert.equal(stripped.includes(sealed.passwordHash), false);
  assert.equal(stripped.includes("4411"), false);
  assert.equal(memberHasLogin(book.load().crew[0]), true);
});

test("short names keep the first name and an initial", () => {
  assert.equal(shortName("Sam Reyes"), "Sam R.");
  assert.equal(shortName("  Mary Ann  de la Cruz "), "Mary C.");
  assert.equal(shortName("Cher"), "Cher");
});
