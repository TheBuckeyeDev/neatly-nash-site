import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import {
  RANGE_LABEL,
  cleanRequests,
  draftRange,
  estimateFill,
  proposeTie,
  rangeBasis,
  editedRange,
  rangeShareable,
  rangeText,
  requestScope,
  spaceRanges,
  type DraftRange,
} from "./capture.ts";
import { commandCenter } from "./home.ts";
import { DEFAULT_SETTINGS, formatMoney, paceFor, priceQuote } from "./pricing.ts";
import type { TaskId } from "./scope.ts";
import { DEMO_JORDAN, DEMO_JORDAN_JOB, DEMO_SAM, demoShelf } from "./sample.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

const PHOTO = "0b0b0b0b-0b0b-4b0b-8b0b-0b0b0b0b0b0b";

function range(value: ReturnType<typeof draftRange>): DraftRange {
  assert.equal("error" in value, false, "error" in value ? value.error : "");
  return value as DraftRange;
}

test("a typical pantry from photos is a range from her rates, never one price", () => {
  const draft = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "typical", understood: "" }, DEFAULT_SETTINGS, "Brentwood"));
  assert.equal(draft.lowCents, 60000);
  assert.equal(draft.highCents, 90000);
  assert.equal(draft.lowDays, 1);
  assert.equal(draft.highDays, 1.5);
  assert.equal(draft.materialsCents, 9000);
  assert.equal(draft.travelCents, 0);
  assert.equal(draft.room, "pantry");
  assert.equal(rangeBasis(draft), "1 to 1½ days at your day rate, $600. From your rates.");
  assert.equal(
    rangeText("Sam Reyes", draft, DEFAULT_SETTINGS),
    "Hi Sam, from your photos, the pantry looks like about $600 to $900 + about $90 supplies at cost. It's firm after I see it.",
  );
  assert.equal("totalCents" in draft, false);
});

test("the range moves with her day rate and her finished jobs", () => {
  const fill = { service: "reset" as const, spaceIds: ["pantry" as const], condition: "typical" as const, understood: "" };
  const higher = range(draftRange(fill, { ...DEFAULT_SETTINGS, dayRateCents: 80000 }));
  assert.equal(higher.lowCents, 80000);
  assert.equal(higher.highCents, 120000);
  const slower = range(draftRange(fill, { ...DEFAULT_SETTINGS, measuredFactor: 1.25 }));
  assert.equal(slower.lowDays, 1.25);
  assert.equal(slower.lowCents, 75000);
});

test("after three stuffed pantries ran long, the stuffed end of the range rises the way the estimate will", () => {
  const stuffed = { service: "reset" as const, spaceIds: ["pantry" as const], rooms: 1, condition: "packed" as const };
  const jobs = [2, 2, 2.25].map((actualDays) => ({ visit: stuffed, actualDays }));
  const fill = { service: "reset" as const, spaceIds: ["pantry" as const], condition: "packed" as const, understood: "" };
  const paced = range(draftRange(fill, DEFAULT_SETTINGS, "", jobs));
  assert.equal(paced.lowCents, 90000);
  assert.equal(paced.highCents, 135000);
  assert.equal(paced.highDays, 2.25);
  assert.equal(paced.paced, true);
  assert.match(rangeBasis(paced), /From your rates and your pace\.$/);
  const onSite = priceQuote({ ...stuffed, materials: [], ownedCreditCents: 0, town: "" }, DEFAULT_SETTINGS, paceFor(stuffed, jobs));
  assert.equal(onSite.ok && onSite.quote.laborCents, paced.highCents);
  assert.equal(range(draftRange(fill, DEFAULT_SETTINGS, "", jobs.slice(0, 2))).paced, undefined);
});

test("a stuffed room reaches down a step, since nothing reads fuller than stuffed", () => {
  const draft = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "packed", understood: "" }, DEFAULT_SETTINGS));
  assert.equal(draft.lowCents, 90000);
  assert.equal(draft.highCents, 105000);
  assert.equal(draft.condition, "packed");
});

test("a capped dorm still comes back as a range inside the cap", () => {
  const draft = range(draftRange({ service: "dorm", condition: "packed", understood: "" }, DEFAULT_SETTINGS));
  assert.equal(draft.highDays <= 1.5, true);
  assert.equal(draft.highCents > draft.lowCents, true);
});

test("travel shows when the client is outside her towns", () => {
  const draft = range(draftRange({ service: "reset", spaceIds: ["closet"], condition: "typical", understood: "" }, DEFAULT_SETTINGS, "Murfreesboro"));
  assert.equal(draft.travelCents, 7500);
  assert.match(rangeText("Lee", draft, DEFAULT_SETTINGS), /\+ \$75 travel\./);
});

test("an unsure photo waits for her to tap the room", () => {
  const draft = draftRange({ condition: "no-system", understood: "From the photo. I'm not sure which room this is. Tap the room." }, DEFAULT_SETTINGS);
  assert.deepEqual(draft, { error: "I'm not sure which room this is. Tap the room." });
});

test("the on-site estimate starts from the photo scope, labeled as a guess", () => {
  const draft = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "packed", understood: "" }, DEFAULT_SETTINGS));
  const fill = estimateFill({ fill: { understood: "Stuffed pantry." }, draft });
  assert.equal(fill.service, "reset");
  assert.deepEqual(fill.spaceIds, ["pantry"]);
  assert.equal(fill.condition, "packed");
  assert.equal(fill.understood, RANGE_LABEL);
});

test("the scope card starts from their photos with the edit already on", () => {
  const stuffed = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "packed", understood: "" }, DEFAULT_SETTINGS));
  assert.deepEqual(requestScope({ body: "", draft: stuffed, fill: null }), { tasks: ["donate", "contain", "label"], offer: [] });
  const neat = range(draftRange({ service: "reset", spaceIds: ["closet"], condition: "typical", understood: "" }, DEFAULT_SETTINGS));
  assert.deepEqual(requestScope({ body: "We're donating a lot", draft: neat, fill: null }), { tasks: ["donate", "contain", "label"], offer: [] });
  const read = { understood: "", tasks: ["sort", "label", "donate"] as TaskId[] };
  assert.deepEqual(requestScope({ body: "", draft: neat, fill: read }), { tasks: ["donate", "contain", "label"], offer: [] });
});

test("the tie comes only from people in her book", () => {
  const shelf = demoShelf("2026-12-07");
  const byPhone = proposeTie("Pics from 615 555 0194", shelf.clients, shelf.jobs);
  assert.equal(byPhone.proposedClientId, DEMO_SAM);
  assert.equal(byPhone.confidence, "matched");

  const byName = proposeTie("Jordan Hale sent the closet again", shelf.clients, shelf.jobs);
  assert.equal(byName.proposedClientId, DEMO_JORDAN);
  assert.equal(byName.proposedJobId, DEMO_JORDAN_JOB);
  assert.equal(byName.confidence, "matched");

  const first = proposeTie("sam's pantry", shelf.clients, shelf.jobs);
  assert.equal(first.proposedClientId, DEMO_SAM);
  assert.equal(first.confidence, "guess");

  const nobody = proposeTie("Here's my pantry. Help!", shelf.clients, shelf.jobs);
  assert.deepEqual(nobody, { proposedClientId: null, proposedJobId: null, confidence: "unsure" });

  const outside = proposeTie("from Sam", shelf.clients, shelf.jobs, "not-in-the-book");
  assert.equal(outside.confidence, "guess");
  const opened = proposeTie("", shelf.clients, shelf.jobs, DEMO_SAM);
  assert.equal(opened.proposedClientId, DEMO_SAM);
  assert.equal(opened.confidence, "matched");
});

test("a shared first name stays unsure", () => {
  const people = [
    { id: "a", name: "Sam Reyes", phone: "" },
    { id: "b", name: "Sam Ortiz", phone: "" },
  ];
  assert.equal(proposeTie("Sam sent the pantry", people, []).confidence, "unsure");
});

test("the range is not shareable until she signs off", () => {
  const draft = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "typical", understood: "" }, DEFAULT_SETTINGS));
  assert.equal(rangeShareable({ draft, rangeSignedAt: null }), false);
  assert.equal(rangeShareable({ draft, rangeSignedAt: "2026-12-07T12:00:00.000Z" }), true);
  assert.equal(rangeShareable({ draft: null, rangeSignedAt: "2026-12-07T12:00:00.000Z" }), false);
});

test("a request lands on the client's record and Home as a Lead job, with no open dollars", () => {
  const book = openBook(memory());
  book.plantDemo("2026-12-07");
  const before = book.load();
  const draft = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "typical", understood: "" }, before.settings, "Brentwood"));
  const saved = book.saveRequest({
    kind: "photo",
    body: "Here's my pantry.",
    understood: "From the photo. This is a pantry, and it looks a normal amount of stuff. The price uses your rates.",
    clientId: DEMO_SAM,
    proposedClientId: DEMO_SAM,
    confidence: "matched",
    fill: { service: "reset", spaceIds: ["pantry"], condition: "typical", understood: "Pantry." },
    draft,
    source: "text",
    imageIds: [PHOTO, "not-an-id"],
  });
  assert.equal("request" in saved, true);
  if (!("request" in saved)) return;
  assert.equal(saved.request.status, "tied");
  assert.deepEqual(saved.request.imageIds, [PHOTO]);

  const shelf = book.load();
  assert.equal(shelf.requests.length, 1);
  assert.equal(shelf.jobs.length, before.jobs.length + 1);
  const lead = shelf.jobs.find((job) => job.id === saved.request.jobId);
  assert.equal(lead?.status, "lead");
  assert.equal(lead?.totalCents, 0);
  assert.equal(lead?.visit?.spaceIds[0], "pantry");

  const priced = book.saveJob(
    {
      clientName: "Sam Reyes",
      input: { service: "reset", spaceIds: ["pantry"], rooms: 1, condition: "typical", town: "Brentwood" },
      intakeRange: draft,
    },
    lead?.id,
  );
  assert.equal("job" in priced && priced.job.id, lead?.id);
  assert.equal("job" in priced && priced.job.status, "estimate_drafted");
  assert.deepEqual("job" in priced && priced.job.intakeRange?.lowCents, draft.lowCents);
  assert.equal(book.load().jobs.length, before.jobs.length + 1);
  const desk = commandCenter(shelf.jobs, shelf.clients, "2026-12-07", shelf.feed, shelf.messages, shelf.requests);
  const plain = commandCenter(shelf.jobs, shelf.clients, "2026-12-07", shelf.feed, shelf.messages);
  assert.equal(desk.due, plain.due);
  assert.equal(desk.drafts.length, 0);
  const row = desk.fresh.find((item) => item.id === lead?.id);
  assert.equal(row?.name, "Sam Reyes");
  assert.equal(row?.money, "About $600 to $900 + about $90 supplies");
  assert.equal(row?.line, "Pantry from 1 photo");
  assert.equal(row?.place, "lead");
  assert.equal(row?.openId, saved.request.id);
  assert.ok(RANGE_LABEL);
});

test("Home's next card says the range when it is about that client, and keeps its verb", () => {
  const shelf = demoShelf("2026-12-07");
  const draft = range(draftRange({ service: "reset", spaceIds: ["pantry"], condition: "typical", understood: "" }, shelf.settings));
  const sam = shelf.clients.filter((person) => person.id === DEMO_SAM);
  const requests = cleanRequests([
    { id: "1a1a1a1a-1a1a-4a1a-8a1a-1a1a1a1a1a1a", kind: "photo", clientId: DEMO_SAM, status: "tied", draft, imageIds: [PHOTO] },
  ]);
  const desk = commandCenter([], sam, "2026-12-07", [], [], requests);
  assert.equal(desk.next?.action, "call");
  assert.equal(desk.next?.why, "From Sam's photos, the pantry is about $600 to $900 + about $90 supplies. Confirm at the walkthrough.");
});

test("saving with no confirmed person files it as captured, and only her tap ties it", () => {
  const book = openBook(memory());
  book.plantDemo("2026-12-07");
  const saved = book.saveRequest({ kind: "photo", body: "", imageIds: [PHOTO], proposedClientId: DEMO_SAM, confidence: "guess" });
  assert.equal("request" in saved, true);
  if (!("request" in saved)) return;
  assert.equal(saved.request.status, "captured");
  assert.equal(saved.request.clientId, null);

  const stranger = book.updateRequest(saved.request.id, { clientId: "99999999-9999-4999-8999-999999999999" });
  assert.deepEqual(stranger, { error: "That client isn't in the book." });
  const early = book.updateRequest(saved.request.id, { status: "priced" });
  assert.deepEqual(early, { error: "Tie it to a client first." });

  const tied = book.updateRequest(saved.request.id, { clientId: DEMO_SAM });
  assert.equal(tied && "request" in tied ? tied.request.status : "", "tied");
  const unsaved = book.updateRequest(saved.request.id, { status: "priced" });
  assert.deepEqual(unsaved, { error: "Save the estimate first." });
  const priced = book.updateRequest(saved.request.id, { status: "priced", jobId: DEMO_JORDAN_JOB });
  assert.equal(priced && "request" in priced ? priced.request.status : "", "priced");

  const desk = commandCenter(book.load().jobs, book.load().clients, "2026-12-07", [], [], book.load().requests);
  assert.equal(desk.drafts.length, 0);
});

test("an empty request is refused and a dropped one leaves Home", () => {
  const book = openBook(memory());
  assert.deepEqual(book.saveRequest({ kind: "photo", body: " ", imageIds: [] }), { error: "Add their photos or their words first." });
  const saved = book.saveRequest({ kind: "note", body: "Can you do my closet?" });
  assert.equal("request" in saved, true);
  if (!("request" in saved)) return;
  assert.equal(commandCenter([], [], "2026-12-07", [], [], book.load().requests).drafts.length, 1);
  book.updateRequest(saved.request.id, { status: "dropped" });
  assert.equal(commandCenter([], [], "2026-12-07", [], [], book.load().requests).drafts.length, 0);
});

test("a broken draft on the shelf is thrown away rather than shown as a price", () => {
  const requests = cleanRequests([
    {
      id: "2b2b2b2b-2b2b-4b2b-8b2b-2b2b2b2b2b2b",
      kind: "photo",
      status: "tied",
      clientId: DEMO_SAM,
      draft: { service: "reset", spaceIds: ["pantry"], condition: "typical", lowCents: 90000, highCents: 90000, lowDays: 1, highDays: 1, materialsCents: 0, travelCents: 0, dayRateCents: 60000 },
    },
    { id: "not-a-uuid", kind: "photo" },
  ]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.draft, null);
});

test("requests ride the book file out and back in", () => {
  const book = openBook(memory());
  book.plantDemo("2026-12-07");
  book.saveRequest({ kind: "note", body: "Pantry photos coming.", clientId: DEMO_SAM });
  const raw = book.exportJson();
  const other = openBook(memory());
  assert.equal("jobs" in other.importJson(raw), true);
  assert.equal(other.load().requests.length, 1);
  assert.equal(other.load().requests[0]?.clientId, DEMO_SAM);
});

test("a saved estimate carries a low-to-high band per space, and rooms add up", () => {
  const lines = spaceRanges(
    { service: "reset", spaceIds: ["pantry", "closet"], rooms: 1, condition: "typical", donate: true },
    DEFAULT_SETTINGS,
  );
  assert.equal(lines.length, 2);
  assert.match(lines[0] ?? "", /^Pantry:/);
  assert.match(lines[1] ?? "", /^Closet:/);
  assert.doesNotMatch(lines.join("\n"), /Rooms add up/);
  assert.doesNotMatch(lines.join("\n"), /supplies/);
  assert.doesNotMatch(lines[0] ?? "", /most likely \$/);
  const one = spaceRanges({ service: "reset", spaceIds: ["linen"], rooms: 1, condition: "packed" }, DEFAULT_SETTINGS);
  assert.ok(one.length >= 1);
  assert.match(one[0] ?? "", /most likely|up to/);

  const house = spaceRanges({ service: "whole-home", spaceIds: [], rooms: 6, condition: "typical" }, DEFAULT_SETTINGS);
  assert.equal(house.length, 1);
  assert.match(house[0] ?? "", /6 rooms/);
  assert.doesNotMatch(house[0] ?? "", /supplies/);
  const priced = priceQuote(
    {
      service: "whole-home",
      spaceIds: [],
      rooms: 6,
      condition: "typical",
      materials: [],
      ownedCreditCents: 0,
      town: "",
    },
    DEFAULT_SETTINGS,
  );
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  assert.match(house[0] ?? "", new RegExp(formatMoney(priced.quote.laborCents).replace(/[$.]/g, "\\$&")));
});

test("an edited range keeps her numbers and rejects a backwards pair", () => {
  const draft = draftRange(
    { service: "reset", spaceIds: ["pantry"], condition: "typical", understood: "A typical pantry reset." },
    DEFAULT_SETTINGS,
  );
  assert.equal("error" in draft, false);
  if ("error" in draft) return;
  const edited = editedRange(draft, 50000, 80000);
  assert.equal("error" in edited, false);
  if ("error" in edited) return;
  assert.equal(edited.lowCents, 50000);
  assert.equal(edited.highCents, 80000);
  assert.equal(edited.room, draft.room);
  assert.equal("error" in editedRange(draft, 80000, 50000), true);
});
