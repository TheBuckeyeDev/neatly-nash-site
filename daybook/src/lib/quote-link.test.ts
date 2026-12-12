import assert from "node:assert/strict";
import test from "node:test";
import { quoteToken, readQuoteToken } from "./quote-link.ts";

test("a client link carries the quote and not a password", () => {
  const quote = {
    who: "Casey",
    business: "Harbor Home",
    service: "The Reset",
    totalCents: 60000,
    depositCents: 30000,
    terms: "50% holds the day. Good for 14 days. Cancel at least 48 hours before the visit to move the day. Inside that window, the deposit stays.",
    payUrl: "https://venmo.com/harbor",
  };
  const token = quoteToken(quote);
  assert.equal(token.includes("password"), false);
  const read = readQuoteToken(`#q=${token}`);
  assert.deepEqual(read, quote);
  assert.equal(readQuoteToken("#q=not-json"), null);
  assert.equal(readQuoteToken(quoteToken({ ...quote, payUrl: "http://pay.example" })), null);
});
