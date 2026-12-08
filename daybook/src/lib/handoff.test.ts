import assert from "node:assert/strict";
import test from "node:test";
import { clientBusinessName, helloText, icsForQuote, mailtoQuote, smsHello, smsQuote, type Handoff } from "./handoff.ts";

const handoff: Handoff = {
  clientName: "Sarah Chen",
  email: "sarah@example.com",
  phone: "(615) 555-0100",
  town: "Franklin",
  serviceName: "The Reset",
  scheduledOn: "2026-12-15",
  spoken: ["The job is $600.", "Materials are about $90, at cost."],
  totalCents: 69000,
};

test("mail and a text carry the words and the total", () => {
  const mail = mailtoQuote(handoff);
  assert.match(mail, /^mailto:sarah%40example.com\?/);
  assert.match(decodeURIComponent(mail), /The total is \$690/);
  const sms = smsQuote(handoff);
  assert.match(sms, /^sms:6155550100\?/);
  assert.match(decodeURIComponent(sms), /The job is \$600/);
});

test("the calendar file is one all-day visit and escapes commas", () => {
  const file = icsForQuote(handoff);
  assert.ok(file);
  assert.equal(file?.filename, "neatly-os-sarah-chen.ics");
  assert.match(file?.body ?? "", /PRODID:-\/\/Neatly OS\/\/EN/);
  assert.match(file?.body ?? "", /DTSTART;VALUE=DATE:20261215/);
  assert.match(file?.body ?? "", /DTEND;VALUE=DATE:20261216/);
  assert.match(file?.body ?? "", /SUMMARY:The Reset\\, Sarah Chen/);
  assert.match(file?.body ?? "", /LOCATION:Franklin/);
  assert.equal(icsForQuote({ ...handoff, scheduledOn: "" }), null);
  const timed = icsForQuote({ ...handoff, startsAt: "09:00", endsAt: "17:00" });
  assert.match(timed?.body ?? "", /DTSTART:20261215T090000/);
  assert.match(timed?.body ?? "", /DTEND:20261215T170000/);
});

test("a client sees her business name, never the app's", () => {
  assert.equal(clientBusinessName(" Neatly Nash "), "Neatly Nash");
  assert.equal(clientBusinessName("Sortlight"), "");
  assert.equal(clientBusinessName("daybook"), "");
  assert.equal(clientBusinessName("Neatly OS"), "");
  assert.equal(clientBusinessName("  neatly os "), "");
  assert.equal(clientBusinessName(undefined), "");

  const named = decodeURIComponent(mailtoQuote({ ...handoff, businessName: "Neatly Nash" }));
  assert.match(named, /subject=Neatly Nash quote for Sarah Chen/);
  for (const businessName of [undefined, "", "Sortlight", "Daybook", "Neatly OS"]) {
    const mail = decodeURIComponent(mailtoQuote({ ...handoff, businessName }));
    assert.match(mail, /subject=Quote for Sarah Chen/);
    assert.doesNotMatch(mail, /Sortlight|Daybook|Neatly OS/i);
  }

  assert.equal(helloText("Sarah Chen", "Neatly Nash"), "Hi Sarah, this is Neatly Nash.");
  assert.equal(helloText("Sarah Chen", "Sortlight"), "Hi Sarah.");
  assert.equal(helloText("Sarah Chen", "Neatly OS"), "Hi Sarah.");
  assert.doesNotMatch(decodeURIComponent(smsHello("Sarah Chen", "(615) 555-0100")), /Sortlight/);
});
