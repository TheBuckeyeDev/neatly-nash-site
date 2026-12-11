import assert from "node:assert/strict";
import test from "node:test";
import { stripeWebhookSecret } from "./payconfig.ts";
import { stripeTestSignature, verifyStripeWebhook } from "./stripe-webhook.ts";

const SECRET = "whsec_" + Buffer.from("test-stripe-webhook-secret-key!!").toString("base64");

test("a stripe webhook secret must look like whsec_…", () => {
  assert.equal(stripeWebhookSecret({}), null);
  assert.equal(stripeWebhookSecret({ STRIPE_WEBHOOK_SECRET: "sk_test_x" }), null);
  assert.equal(stripeWebhookSecret({ STRIPE_WEBHOOK_SECRET: SECRET }), SECRET);
});

test("a signed stripe webhook is accepted, and a forged or stale one is refused", () => {
  const payload = JSON.stringify({
    type: "checkout.session.completed",
    data: { object: { metadata: { sortlight_ref: "job-1:deposit", sortlight_owner: "user-1" } } },
  });
  const now = 1_700_000_000;
  const header = stripeTestSignature(payload, SECRET, now);
  const event = verifyStripeWebhook(payload, header, SECRET, now);
  assert.equal(event?.type, "checkout.session.completed");
  assert.equal(event?.data?.object?.metadata?.sortlight_ref, "job-1:deposit");

  assert.equal(verifyStripeWebhook(payload, header, null, now), null);
  assert.equal(verifyStripeWebhook(payload, null, SECRET, now), null);
  assert.equal(verifyStripeWebhook(payload, "t=1,v1=deadbeef", SECRET, now), null);
  assert.equal(verifyStripeWebhook(` ${payload}`, header, SECRET, now), null);
  assert.equal(verifyStripeWebhook(payload, header, SECRET, now + 301), null);
  assert.equal(verifyStripeWebhook("{", header, SECRET, now), null);
});
