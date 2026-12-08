import assert from "node:assert/strict";
import test from "node:test";
import { clientBusinessName } from "./handoff.ts";
import { DEFAULT_SETTINGS, type Settings } from "./pricing.ts";
import { longDate, suggestTuneUpDay, tuneUpLinks, tuneUpOffer, type TuneUpJob } from "./tuneup.ts";

const settings: Settings = { ...DEFAULT_SETTINGS, businessName: "Neatly Nash" };

const pantry: TuneUpJob = {
  clientName: "Sarah Chen",
  phone: "(615) 555-0100",
  email: "sarah@example.com",
  town: "Franklin",
  visit: { service: "reset", spaceIds: ["pantry"], rooms: 0, condition: "typical" },
};

function offer(job: TuneUpJob = pantry, rates: Settings = settings, when: { today: string; taken?: string[]; on?: string } = { today: "2026-12-07" }) {
  const result = tuneUpOffer(job, rates, when);
  assert.ok(result.ok);
  return result.offer;
}

test("a done pantry is offered a half-day tune-up at her rate, one season out", () => {
  const made = offer();
  assert.equal(made.quote.laborDays, 0.5);
  assert.equal(made.quote.totalCents, 30000);
  assert.equal(made.suggestedOn, "2027-03-08");
  assert.equal(longDate(made.suggestedOn), "Monday, March 8");
  assert.deepEqual(made.handoff?.spoken, [
    "Hi Sarah, it's Neatly Nash. Thank you for today.",
    "To keep your pantry working, I offer a Seasonal Tune-Up: ½ day for $300.",
    "I could come back Monday, March 8. Want me to hold it?",
  ]);
  assert.equal(made.handoff?.serviceName, "Seasonal Tune-Up");
});

test("how full it was only moves the tune-up halfway", () => {
  const packed = offer({ ...pantry, visit: { ...pantry.visit!, condition: "packed" } });
  assert.equal(packed.quote.laborDays, 0.75);
  assert.equal(packed.quote.totalCents, 45000);
  const faster = offer(pantry, { ...settings, dayRateCents: 80000 });
  assert.equal(faster.quote.totalCents, 40000);
});

test("travel outside her towns is in the price and said once", () => {
  const far = offer({ ...pantry, town: "Murfreesboro" });
  assert.equal(far.quote.totalCents, 37500);
  assert.match(far.handoff?.spoken[1] ?? "", /½ day for \$375, travel included\./);
});

test("the suggested day steps past days already booked, and she can pick another", () => {
  assert.equal(suggestTuneUpDay("2026-12-07", ["2027-03-08"]), "2027-03-15");
  assert.equal(suggestTuneUpDay("2026-12-07", ["2027-03-08", "2027-03-15"]), "2027-03-22");
  const picked = offer(pantry, settings, { today: "2026-12-07", on: "2027-04-02" });
  assert.equal(picked.suggestedOn, "2027-03-08");
  assert.equal(picked.scheduledOn, "2027-04-02");
  assert.match(picked.handoff?.spoken[2] ?? "", /Friday, April 2/);
  assert.equal(offer(pantry, settings, { today: "2026-12-07", on: "soon" }).scheduledOn, "2027-03-08");
});

test("the client never reads the product name", () => {
  assert.equal(clientBusinessName(" Neatly Nash "), "Neatly Nash");
  for (const name of ["Sortlight", "  sortlight ", "Daybook", "Neatly OS", "  neatly os ", ""]) {
    const unnamed = offer(pantry, { ...settings, businessName: name });
    assert.equal(unnamed.handoff, null);
    assert.equal(unnamed.quote.totalCents, 30000);
  }
  assert.equal(offer(pantry, DEFAULT_SETTINGS).handoff, null);

  const links = tuneUpLinks(offer().handoff!);
  assert.doesNotMatch(decodeURIComponent(links.text ?? ""), /Sortlight/);
  assert.doesNotMatch(decodeURIComponent(links.mail ?? ""), /Sortlight/);
  assert.doesNotMatch(decodeURIComponent(links.google ?? ""), /Sortlight/);
});

test("the offer goes out through the text, email, and calendar handoffs", () => {
  const links = tuneUpLinks(offer().handoff!);
  assert.match(links.text ?? "", /^sms:6155550100\?body=/);
  assert.match(decodeURIComponent(links.text ?? ""), /it's Neatly Nash/);
  assert.doesNotMatch(decodeURIComponent(links.text ?? ""), /The total is/);
  assert.match(links.mail ?? "", /^mailto:sarah%40example.com\?/);
  assert.match(decodeURIComponent(links.mail ?? ""), /subject=Neatly Nash quote for Sarah Chen/);
  assert.match(links.google ?? "", /dates=20270308%2F20270309/);
  assert.equal(links.file?.filename, "sortlight-sarah-chen.ics");
  assert.match(links.file?.body ?? "", /DTSTART;VALUE=DATE:20270308/);
  assert.match(links.file?.body ?? "", /SUMMARY:Seasonal Tune-Up\\, Sarah Chen/);

  const noContact = tuneUpLinks(offer({ ...pantry, phone: "555-01", email: "" }).handoff!);
  assert.equal(noContact.text, null);
  assert.equal(noContact.mail, null);
});

test("a whole home or a job with no visit still gets a plain offer", () => {
  const home = offer({ ...pantry, visit: { service: "whole-home", spaceIds: [], rooms: 8, condition: "typical" } });
  assert.equal(home.quote.totalCents, 30000);
  assert.match(home.handoff?.spoken[1] ?? "", /To keep everything we set up working/);
  const kitchen = offer({ ...pantry, visit: { service: "reset", spaceIds: ["kitchen"], rooms: 0, condition: "typical" } });
  assert.match(kitchen.handoff?.spoken[1] ?? "", /To keep your kitchen working/);
  const bare = offer({ ...pantry, visit: undefined });
  assert.equal(bare.quote.totalCents, 30000);
});
