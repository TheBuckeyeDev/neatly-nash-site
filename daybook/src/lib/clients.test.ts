import assert from "node:assert/strict";
import test from "node:test";
import { accounts, ensurePeople, personKey, upsertPerson, type ClientJob, type Person } from "./clients.ts";

const today = "2026-12-06";

function job(patch: Partial<ClientJob> & Pick<ClientJob, "id" | "clientName">): ClientJob {
  return {
    serviceName: "The Reset",
    town: "Franklin",
    status: "quoted",
    totalCents: 60000,
    scheduledOn: null,
    phone: "",
    email: "",
    ...patch,
  };
}

test("two jobs for the same name are one client", () => {
  const people = ensurePeople(
    [],
    [job({ id: "a", clientName: "Sarah Chen", phone: "6155550100" }), job({ id: "b", clientName: "sarah chen", town: "Nashville" })],
  );
  assert.equal(people.length, 1);
  assert.equal(people[0]?.phone, "6155550100");
  assert.equal(people[0]?.town, "Franklin");
  assert.equal(personKey(" Sarah  Chen "), personKey("sarah chen"));
});

test("a client can exist before a job, and a blank name is refused", () => {
  const made = upsertPerson([], { name: "Alex", phone: "6155550199", town: "Brentwood" });
  assert.equal("person" in made, true);
  if (!("person" in made)) return;
  assert.equal(made.person.name, "Alex");
  const blank = upsertPerson(made.people, { name: "  " });
  assert.equal("error" in blank ? blank.error : "", "Add a name first.");
  const rows = accounts(made.people, [], today);
  assert.equal(rows[0]?.next, "Call them");
  assert.equal(rows[0]?.openCents, 0);
  assert.equal(rows[0]?.person.source, "");
  const called = upsertPerson(made.people, { id: made.person.id, name: "Alex", reached: true });
  assert.equal("person" in called, true);
  if (!("person" in called)) return;
  assert.equal(accounts(called.people, [], today)[0]?.next, "Price a room");
});

test("the client's next step is the open job", () => {
  const person: Person = { id: "p1", name: "Sarah", phone: "6155550100", email: "", town: "Franklin", notes: "", source: "", reached: true };
  const rows = accounts(
    [person],
    [
      job({ id: "done", clientName: "Sarah", clientId: "p1", status: "done", scheduledOn: "2026-12-01" }),
      job({ id: "open", clientName: "Sarah", clientId: "p1", status: "quoted", totalCents: 120000 }),
    ],
    today,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.next, "Mark paid");
  assert.equal(rows[0]?.status, "Not invoiced");
  assert.equal(rows[0]?.owedCents, 60000);
  assert.equal(rows[0]?.openCents, 120000);
  assert.equal(rows[0]?.jobs.length, 2);
});
