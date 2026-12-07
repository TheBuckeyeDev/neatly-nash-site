import assert from "node:assert/strict";
import test from "node:test";
import { chargeCard } from "./card.ts";

const today = "2026-12-07";

test("a valid card charges down to the last four", () => {
  const paid = chargeCard({ number: "4242 4242 4242 4242", expiry: "12/28", cvc: "123", zip: "37215" }, today);
  assert.equal("last4" in paid, true);
  if (!("last4" in paid)) return;
  assert.equal(paid.last4, "4242");
});

test("a bad card, an old card, and a short code are refused", () => {
  assert.equal(chargeCard({ number: "4242424242424243", expiry: "12/28", cvc: "123", zip: "37215" }, today).error, "That card number isn't valid.");
  assert.equal(chargeCard({ number: "4242424242424242", expiry: "11/26", cvc: "123", zip: "37215" }, today).error, "That card is expired.");
  assert.equal(chargeCard({ number: "4242424242424242", expiry: "12/28", cvc: "12", zip: "37215" }, today).error, "The security code is 3 or 4 digits.");
});
