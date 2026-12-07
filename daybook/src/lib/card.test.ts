import assert from "node:assert/strict";
import test from "node:test";
import { recordCardPayment } from "./card.ts";

test("a card payment is recorded by its last four", () => {
  const paid = recordCardPayment({ last4: " 4242 " });
  assert.equal("last4" in paid, true);
  if (!("last4" in paid)) return;
  assert.equal(paid.last4, "4242");
});

test("anything but four digits is refused, so a full card number is never kept", () => {
  const refused = "Enter the last four digits on the card.";
  assert.deepEqual(recordCardPayment({ last4: "4242424242424242" }), { error: refused });
  assert.deepEqual(recordCardPayment({ last4: "424" }), { error: refused });
  assert.deepEqual(recordCardPayment({ last4: "42a2" }), { error: refused });
  assert.deepEqual(recordCardPayment({ last4: "" }), { error: refused });
});
