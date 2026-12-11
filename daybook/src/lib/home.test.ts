import assert from "node:assert/strict";
import test from "node:test";
import type { FeedItem } from "./book.ts";
import { daysOut, nudgeText } from "./estimate.ts";
import { commandCenter } from "./home.ts";
import { demoShelf } from "./sample.ts";

test("home is the business, and today's visit leads", () => {
  const shelf = demoShelf("2026-12-07");
  const desk = commandCenter(shelf.jobs, shelf.clients, "2026-12-07");
  assert.equal(desk.next?.statusText, "Booked");
  assert.equal(desk.next?.nextAction, "On the books");
  assert.equal(desk.next?.line, "On the books");
  assert.match(desk.next?.why ?? "", /Casey Nguyen is booked for/);
  assert.ok(desk.todo.length > 0);
  assert.equal(desk.week.some((row) => row.name === "Maya Ellis" && row.statusText === "Booked" && row.nextAction === "On the books"), true);
  assert.equal(desk.calendar.some((row) => row.name === "Maya Ellis" && row.when === "Dec 9 · 9 AM–5 PM"), true);
  assert.equal(desk.book.some((row) => row.name === "Maya Ellis" && row.place === "invoice" && row.line.includes("9 AM")), true);
  assert.equal(desk.book.some((row) => row.name === "Jordan Hale" && row.place === "estimate"), true);
  assert.equal(desk.book.some((row) => row.name === "Sam Reyes" && row.place === "thread"), true);
  assert.equal(desk.book.some((row) => row.name === "Drew Patel"), true);
  assert.equal(desk.inbox.some((row) => row.name === "Sam Reyes" && row.kind === "text" && row.line.includes("Brentwood")), true);
  assert.equal(desk.inbox.some((row) => row.name === "Drew Patel" && row.kind === "call"), true);
  assert.equal(desk.history.some((row) => row.name === "Avery Quinn" && row.state === "Done"), true);
  assert.equal(desk.history.some((row) => row.name === "Jordan Hale" && row.state === "Estimate out"), true);
  assert.equal(desk.invoices.some((row) => row.name === "Maya Ellis" && row.paid === false), true);
  assert.equal(desk.invoices.some((row) => row.name === "Avery Quinn" && row.paid === true), true);
  assert.match(desk.financing?.plan ?? "", /holds the day/);
  assert.equal(desk.financing?.name, "Jordan Hale");
  assert.equal(desk.estimate?.from, "From the photo");
  assert.match(desk.estimate?.detail ?? "", /closet/);
  assert.equal(desk.posts.length, 3);
  assert.match(desk.posts[0]?.body ?? "", /Franklin pantry/);
  assert.match(desk.posts[2]?.body ?? "", /Jordan Hale/);
  assert.match(desk.invoices.find((row) => row.name === "Maya Ellis")?.detail ?? "", /SL-/);
  assert.equal(desk.social?.name, "Sam Reyes");
  assert.match(desk.social?.line ?? "", /pantry post/);
});

test("waiting estimates are oldest first, and each age gets its own nudge", () => {
  const today = "2026-12-10";
  const shelf = demoShelf(today);
  const desk = commandCenter(shelf.jobs, shelf.clients, today);
  const names = desk.waiting.filter((row) => row.nudge).map((row) => row.name);
  assert.deepEqual(names.slice(0, 4), ["Priya Shah", "Jordan Hale", "Quinn Harper", "Robin Blake"]);
  assert.match(desk.waiting.find((row) => row.name === "Priya Shah")?.line ?? "", /9 days/);
  assert.match(desk.waiting.find((row) => row.name === "Jordan Hale")?.line ?? "", /4 days/);
  assert.match(desk.waiting.find((row) => row.name === "Robin Blake")?.line ?? "", /1 day/);
  assert.match(desk.waitingOld, /waiting over 3 days/);
  const drafts = ["Priya Shah", "Jordan Hale", "Robin Blake"].map((name) => {
    const job = shelf.jobs.find((item) => item.clientName === name);
    if (!job) throw new Error(name);
    return nudgeText(job, daysOut(job, today) ?? 1);
  });
  assert.equal(new Set(drafts).size, 3);
  assert.match(drafts[0] ?? "", /kitchen/);
  assert.match(drafts[1] ?? "", /closet/);
  assert.match(drafts[2] ?? "", /garage/);
});

test("her private notes on a client never become a review or a post", () => {
  const shelf = demoShelf("2026-12-07");
  const avery = shelf.clients.find((person) => person.name === "Avery Quinn");
  assert.ok(avery);
  const clients = shelf.clients.map((person) =>
    person.id === avery.id ? { ...person, notes: "Private: slow to pay, husband hates clutter talk." } : person,
  );
  const desk = commandCenter(shelf.jobs, clients, "2026-12-07");
  assert.equal(desk.review, null);
  assert.doesNotMatch(desk.posts.map((post) => post.body).join("\n"), /Private|slow to pay/);

  const said: FeedItem = {
    id: "22222222-2222-4222-8222-222222222222",
    kind: "review",
    name: "Avery Quinn",
    line: "The pantry finally makes sense.",
    at: "2026-12-07T16:00:00.000Z",
    clientId: avery.id,
    jobId: "",
  };
  const reviewed = commandCenter(shelf.jobs, clients, "2026-12-07", [said]);
  assert.equal(reviewed.review?.name, "Avery Quinn");
  assert.match(reviewed.review?.line ?? "", /pantry finally makes sense/);
  assert.match(reviewed.review?.ask ?? "", /Maya Ellis/);
  assert.match(reviewed.posts[1]?.body ?? "", /pantry finally makes sense/);
  assert.doesNotMatch(reviewed.posts.map((post) => post.body).join("\n"), /Private|slow to pay/);
});

test("a new booking, text, call, estimate, invoice, and review show on home", () => {
  const jobs = [
    {
      id: "job-book",
      clientName: "Nina Cole",
      clientId: "nina",
      phone: "615-555-0101",
      email: "",
      town: "Franklin",
      serviceName: "A few rooms",
      status: "booked",
      totalCents: 40000,
      scheduledOn: "2026-12-12",
      notes: "",
      spoken: [],
      visit: { spaceIds: ["pantry"] },
    },
    {
      id: "job-quote",
      clientName: "Luis Ortega",
      clientId: "luis",
      phone: "615-555-0102",
      email: "",
      town: "Nashville",
      serviceName: "A few rooms",
      status: "quoted",
      totalCents: 25000,
      scheduledOn: null,
      notes: "Kitchen.",
      spoken: [],
      visit: { spaceIds: ["kitchen"] },
    },
    {
      id: "job-bill",
      clientName: "Ruth Nguyen",
      clientId: "ruth",
      phone: "615-555-0103",
      email: "",
      town: "Brentwood",
      serviceName: "A few rooms",
      status: "done",
      totalCents: 18000,
      scheduledOn: "2026-12-01",
      notes: "",
      spoken: [],
      paidOn: null,
      visit: { spaceIds: ["closet"] },
    },
  ];
  const clients = [
    { id: "nina", name: "Nina Cole", phone: "615-555-0101", email: "", town: "Franklin", notes: "", source: "" as const, reached: true },
    { id: "luis", name: "Luis Ortega", phone: "615-555-0102", email: "", town: "Nashville", notes: "", source: "" as const, reached: true },
    { id: "ruth", name: "Ruth Nguyen", phone: "615-555-0103", email: "", town: "Brentwood", notes: "", source: "" as const, reached: true },
  ];
  const feed: FeedItem[] = [
    { id: "11111111-1111-4111-8111-111111111111", kind: "review", name: "Ruth Nguyen", line: "The closet is easy to use.", at: "2026-12-07T16:00:00.000Z", clientId: "ruth", jobId: "job-bill" },
    { id: "22222222-2222-4222-8222-222222222222", kind: "call", name: "Luis Ortega", line: "Call with Luis Ortega.", at: "2026-12-07T15:30:00.000Z", clientId: "luis", jobId: "" },
    { id: "33333333-3333-4333-8333-333333333333", kind: "text", name: "Nina Cole", line: "Text to Nina Cole.", at: "2026-12-07T15:00:00.000Z", clientId: "nina", jobId: "job-book" },
  ];
  const desk = commandCenter(jobs, clients, "2026-12-07", feed);
  assert.equal(desk.calendar.some((row) => row.name === "Nina Cole" && row.when === "Dec 12"), true);
  assert.equal(desk.history.some((row) => row.name === "Nina Cole" && row.state === "Booked"), true);
  assert.equal(desk.inbox.some((row) => row.kind === "text" && row.line === "Text to Nina Cole."), true);
  assert.equal(desk.inbox.some((row) => row.kind === "call" && row.name === "Luis Ortega"), true);
  assert.equal(desk.estimate?.name, "Luis Ortega");
  assert.equal(desk.estimate?.from, "From the rooms");
  assert.equal(desk.invoices.some((row) => row.name === "Ruth Nguyen" && row.paid === false), true);
  assert.equal(desk.review?.name, "Ruth Nguyen");
  assert.match(desk.review?.line ?? "", /closet is easy/);
});

test("Home is her day: Next once, then this week, then what waits on clients, and nothing paid", () => {
  const shelf = demoShelf("2026-12-07");
  const desk = commandCenter(shelf.jobs, shelf.clients, "2026-12-07");
  const listed = [...desk.fresh, ...desk.week, ...desk.waiting];
  assert.equal(desk.week.some((row) => row.name === "Maya Ellis"), true);
  assert.equal(new Set(listed.map((row) => row.id)).size, listed.length);
  const paid = shelf.jobs.filter((job) => job.paidOn).map((job) => job.id);
  assert.equal(listed.some((row) => paid.includes(row.id)), false);
  for (const row of desk.week) {
    const job = shelf.jobs.find((item) => item.id === row.id);
    assert.ok(job?.scheduledOn && job.scheduledOn >= "2026-12-07" && job.scheduledOn <= "2026-12-13");
  }
  assert.equal(desk.waiting.some((row) => row.name === "Jordan Hale" && row.statusText === "Estimate out" && row.nextAction === "Nudge them"), true);
});

test("a Lead job from photos asks her to start the estimate", () => {
  const lead = {
    id: "1e1e1e1e-1e1e-4e1e-8e1e-1e1e1e1e1e1e",
    clientName: "Lee Park",
    phone: "615-555-0100",
    email: "",
    town: "Nashville",
    serviceName: "Reset",
    status: "lead",
    totalCents: 0,
    scheduledOn: null,
    notes: "",
    spoken: [],
    visit: { spaceIds: ["pantry"] },
  };
  const desk = commandCenter([lead], [], "2026-12-07");
  assert.equal(desk.next?.action, "price");
  assert.equal(desk.next?.label, "Start the estimate");
  assert.equal(desk.next?.statusText, "Lead");
  assert.equal(desk.next?.line, "Start the estimate");
  assert.equal(desk.due, "Nothing open yet");
});

test("a passed visit stays on her Home with the helper's name", () => {
  const shelf = demoShelf("2026-12-07");
  const jobs = shelf.jobs.map((job) => (job.clientName === "Casey Nguyen" ? { ...job, scheduledOn: "2026-12-11", helperName: "Jo" } : job));
  const desk = commandCenter(jobs, shelf.clients, "2026-12-07");
  assert.equal(desk.week.find((row) => row.name === "Casey Nguyen")?.who, "Jo");
});
