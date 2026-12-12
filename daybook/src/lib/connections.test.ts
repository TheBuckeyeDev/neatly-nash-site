import assert from "node:assert/strict";
import test from "node:test";
import {
  BIN_AMAZON,
  BIN_STORE,
  booksCsv,
  quickBooksCsv,
  booksMailto,
  businessLink,
  calendarHome,
  callUrl,
  cleanConnections,
  clientBrief,
  clientHome,
  connectionProblem,
  deskPicture,
  googleCalendarUrl,
  chimeSign,
  payInstruction,
  payReady,
  paymentUrl,
  suppliesFromLines,
  type Connections,
} from "./connections.ts";
import type { Handoff } from "./handoff.ts";

const handoff: Handoff = {
  clientName: "Sarah Chen",
  email: "sarah@example.com",
  phone: "(615) 555-0100",
  town: "Franklin",
  serviceName: "The Reset",
  scheduledOn: "2026-12-15",
  spoken: ["The job is $600."],
  totalCents: 69000,
};

const connected: Connections = {
  ...cleanConnections(undefined),
  payWith: "venmo",
  venmo: "neatlynash",
  bookkeeperEmail: "books@example.com",
};

test("the desk shows what is waiting, what is booked, and the next visit", () => {
  const picture = deskPicture(
    [
      job("Sarah", "quoted", 69000, "2026-12-20"),
      job("Emma", "booked", 105000, "2026-12-12"),
      job("Mia", "done", 60000, "2026-12-01"),
      job("Lena", "quoted", 45000, null),
    ],
    "2026-12-10",
  );
  assert.equal(picture.quotedCount, 2);
  assert.equal(picture.quotedCents, 114000);
  assert.equal(picture.bookedCount, 1);
  assert.equal(picture.bookedCents, 105000);
  assert.equal(picture.finishedCount, 1);
  assert.equal(picture.next?.clientName, "Emma");
});

test("a past visit is not the next one", () => {
  const picture = deskPicture([job("Sarah", "booked", 69000, "2026-12-01")], "2026-12-10");
  assert.equal(picture.next, null);
});

test("Google Calendar opens with the visit filled in", () => {
  const url = new URL(googleCalendarUrl(handoff) ?? "");
  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), "The Reset, Sarah Chen");
  assert.equal(url.searchParams.get("dates"), "20261215/20261216");
  assert.equal(url.searchParams.get("location"), "Franklin");
  assert.match(url.searchParams.get("details") ?? "", /Client pays \$690/);
  assert.equal(googleCalendarUrl({ ...handoff, scheduledOn: "" }), null);
});

test("Venmo requests the exact total, and a bad username is refused", () => {
  const url = new URL(paymentUrl(connected, handoff) ?? "");
  assert.equal(url.searchParams.get("recipients"), "neatlynash");
  assert.equal(url.searchParams.get("amount"), "690.00");
  assert.equal(url.searchParams.get("txn"), "pay");
  assert.equal(connectionProblem({ ...connected, venmo: "not a user" }), "A Venmo username is letters and numbers, without the @.");
  assert.equal(paymentUrl({ ...connected, venmo: "@neatlynash" }, handoff) !== null, true);
});

test("the Venmo note and the books email use her name, or none, never the app's", () => {
  const named = new URL(paymentUrl(connected, { ...handoff, businessName: "Neatly Nash" }) ?? "");
  assert.equal(named.searchParams.get("note"), "Neatly Nash, The Reset");
  const unnamed = new URL(paymentUrl(connected, { ...handoff, businessName: "Sortlight" }) ?? "");
  assert.equal(unnamed.searchParams.get("note"), "The Reset");
  const product = new URL(paymentUrl(connected, { ...handoff, businessName: "Neatly OS" }) ?? "");
  assert.equal(product.searchParams.get("note"), "The Reset");
  assert.doesNotMatch(decodeURIComponent(booksMailto(connected, handoff) ?? ""), /Sortlight/);
});

test("Cash App, Stripe, and Square stay on their own sites", () => {
  const cash = paymentUrl({ ...connected, payWith: "cash", cashTag: "$NeatlyNash" }, handoff);
  assert.equal(cash, "https://cash.app/$NeatlyNash/690.00");
  const stripe = new URL(
    paymentUrl({ ...connected, payWith: "stripe", stripeLink: "https://buy.stripe.com/test_abc" }, handoff) ?? "",
  );
  assert.equal(stripe.hostname, "buy.stripe.com");
  assert.equal(stripe.search, "");
  assert.doesNotMatch(stripe.toString(), /sarah/i);
  assert.equal(paymentUrl({ ...connected, payWith: "stripe", stripeLink: "javascript:alert(1)" }, handoff), null);
  assert.match(connectionProblem({ stripeLink: "https://evil.example/pay" }) ?? "", /buy\.stripe\.com/);
  assert.equal(
    paymentUrl({ ...connected, payWith: "square", squareLink: "https://square.link/u/abcd" }, handoff),
    "https://square.link/u/abcd",
  );
});

test("Chime is a $ChimeSign the client pays in the Chime app, not a link", () => {
  const chime = cleanConnections({ ...connected, payWith: "chime", chimeSign: "$NeatlyNash" });
  assert.equal(chime.chimeSign, "NeatlyNash");
  assert.equal(paymentUrl(chime, handoff), null);
  assert.equal(chimeSign(chime), "$NeatlyNash");
  assert.equal(
    payInstruction(chime, 15000),
    "Pay $150 to $NeatlyNash with Chime Pay Anyone (from a Chime account): https://www.chime.com/pay-anyone/",
  );
  assert.equal(payReady(chime), true);
  assert.equal(payInstruction({ ...chime, chimeSign: "" }, 15000), null);
  assert.equal(payInstruction({ ...chime, payWith: "venmo" }, 15000), null);
  assert.match(connectionProblem({ chimeSign: "neat ly" }) ?? "", /ChimeSign/);
  assert.equal(cleanConnections({ payWith: "zelle" }).payWith, "");
});

test("the books file names the money, and a formula in a name stays text", () => {
  const csv = booksCsv([
    {
      ...job("=Sarah", "quoted", 69000, "2026-12-15"),
      laborCents: 60000,
      materialsCents: 9000,
      travelCents: 0,
      town: "Franklin, TN",
    },
  ]);
  assert.match(csv, /Date,Client,Service/);
  assert.match(csv, /'=Sarah/);
  assert.match(csv, /"Franklin, TN"/);
  assert.match(csv, /600\.00,90\.00,0\.00,690\.00/);
  const mail = booksMailto(connected, handoff);
  assert.match(mail ?? "", /^mailto:books%40example.com\?/);
  assert.equal(booksMailto({ ...connected, bookkeeperEmail: "" }, handoff), null);
  const quick = quickBooksCsv([
    { ...job("Maya", "done", 60000, "2026-12-13"), paidOn: "2026-12-13", town: "Franklin" },
    job("Sam", "quoted", 40000, "2026-12-01"),
  ]);
  assert.match(quick, /Date,Description,Amount/);
  assert.match(quick, /600\.00/);
  assert.equal(quick.includes("Sam"), false);
});

test("HoneyBook opens at home, and a pasted address has to be theirs", () => {
  assert.equal(clientHome(cleanConnections(undefined)), "https://www.honeybook.com/app/home");
  const custom = cleanConnections({ clientTool: "honeybook", clientUrl: "https://studio.honeybook.com/app" });
  assert.equal(clientHome(custom), "https://studio.honeybook.com/app");
  assert.match(connectionProblem({ clientUrl: "https://evil.example" }) ?? "", /honeybook\.com/);
  assert.match(clientBrief(handoff), /Sarah Chen/);
  assert.match(clientBrief(handoff), /The job is \$600/);
});

test("a call needs a real number, and the calendar opens at home", () => {
  assert.equal(callUrl("(615) 555-0100"), "tel:6155550100");
  assert.equal(callUrl("555"), null);
  assert.equal(calendarHome(), "https://calendar.google.com/calendar/r");
});

test("Google Business, Instagram, and Facebook only keep their own links", () => {
  const saved = cleanConnections({
    googleBusiness: "https://g.page/neatlynash",
    instagram: "https://www.instagram.com/neatlynash/",
    facebook: "https://www.facebook.com/neatlynash",
  });
  assert.equal(saved.googleBusiness, "https://g.page/neatlynash");
  assert.equal(saved.instagram, "https://www.instagram.com/neatlynash/");
  assert.equal(saved.facebook, "https://www.facebook.com/neatlynash");
  assert.equal(businessLink("https://www.google.com/maps/place/Neatly+Nash"), "https://www.google.com/maps/place/Neatly+Nash");
  assert.equal(businessLink("https://google.com/search?q=bins"), "");
  assert.match(connectionProblem({ googleBusiness: "https://evil.example" }) ?? "", /Google Business/);
  assert.match(connectionProblem({ instagram: "https://evil.example/me" }) ?? "", /instagram.com/);
  assert.equal(BIN_STORE.startsWith("https://www.containerstore.com"), true);
  assert.match(BIN_AMAZON, /amazon.com/);
});

test("bins on the quote become a Container Store search and an Amazon search", () => {
  const links = suppliesFromLines([
    { label: "Pantry", detail: "1 day" },
    { label: "Medium open bin", detail: "4 each at $12" },
  ]);
  assert.equal(links.length, 1);
  assert.equal(links[0]?.qty, 4);
  assert.equal(links[0]?.containerStore, "https://www.containerstore.com/s/search?q=Medium%20open%20bin");
  assert.equal(links[0]?.amazon, "https://www.amazon.com/s?k=Medium%20open%20bin");
});

function job(clientName: string, status: string, totalCents: number, scheduledOn: string | null): DeskJob {
  return {
    clientName,
    serviceName: "The Reset",
    status,
    totalCents,
    laborCents: totalCents,
    materialsCents: 0,
    travelCents: 0,
    town: "",
    scheduledOn,
  };
}

type DeskJob = import("./connections.ts").DeskJob;
