import assert from "node:assert/strict";
import test from "node:test";
import { cleanPayRequest, cleanStatus, connectedAccount } from "./pay.ts";
import { appOrigin, available, plaidConfig, squareConfig, stripeConfig } from "./payconfig.ts";
import { readState, seal, signState, tokenKey, unseal } from "./secrets.ts";

const KEY_HEX = "11".repeat(32);
const key = tokenKey(KEY_HEX)!;

test("a sealed token opens only with the same key and is not the plain text", () => {
  const sealed = seal(JSON.stringify({ access: "access-sandbox-123" }), key);
  assert.doesNotMatch(sealed, /access-sandbox/);
  assert.equal(unseal(sealed, key), '{"access":"access-sandbox-123"}');
  assert.equal(unseal(sealed, tokenKey("22".repeat(32))!), null);
  const [v, iv, tag, body] = sealed.split(".");
  assert.equal(unseal([v, iv, tag, `${body}x`].join("."), key), null);
});

test("the token key must be 32 bytes, in hex or base64", () => {
  assert.equal(tokenKey(""), null);
  assert.equal(tokenKey("short"), null);
  assert.equal(tokenKey(Buffer.alloc(32, 7).toString("base64"))?.length, 32);
});

test("the OAuth state is signed, scoped to one owner, and expires", () => {
  const now = Date.UTC(2026, 11, 7, 12);
  const state = signState("user-1", "stripe", "nonce-1", key, now);
  assert.deepEqual(readState(state, key, now), { owner: "user-1", provider: "stripe", nonce: "nonce-1", exp: now / 1000 + 600 });
  assert.equal(readState(state, key, now + 601_000), null);
  assert.equal(readState(state, tokenKey("22".repeat(32))!, now), null);
  const [body, mac] = state.split(".");
  const forged = Buffer.from(JSON.stringify({ owner: "user-2", provider: "stripe", nonce: "nonce-1", exp: now / 1000 + 600 })).toString("base64url");
  assert.equal(readState(`${forged}.${mac}`, key, now), null);
  assert.equal(readState(body, key, now), null);
});

test("every account stays off until its keys and the token key are set", () => {
  assert.deepEqual(available({}), { stripe: false, square: false, plaid: false });
  const stripe = { STRIPE_SECRET_KEY: "sk_test_abc", STRIPE_CONNECT_CLIENT_ID: "ca_123" };
  assert.equal(stripeConfig(stripe), null);
  assert.deepEqual(stripeConfig({ ...stripe, DAYBOOK_TOKEN_KEY: KEY_HEX }), { secretKey: "sk_test_abc", clientId: "ca_123" });
  assert.equal(stripeConfig({ STRIPE_SECRET_KEY: "pk_test_abc", STRIPE_CONNECT_CLIENT_ID: "ca_123", DAYBOOK_TOKEN_KEY: KEY_HEX }), null);
  const square = { SQUARE_APP_ID: "sandbox-sq0idb-1", SQUARE_APP_SECRET: "s", DAYBOOK_TOKEN_KEY: KEY_HEX };
  assert.equal(squareConfig(square)?.base, "https://connect.squareupsandbox.com");
  assert.equal(squareConfig({ ...square, SQUARE_APP_ID: "sq0idp-1" })?.base, "https://connect.squareup.com");
  assert.equal(squareConfig({ ...square, DAYBOOK_TOKEN_KEY: "" }), null);
  const plaid = { PLAID_CLIENT_ID: "c", PLAID_SECRET: "s", DAYBOOK_TOKEN_KEY: KEY_HEX };
  assert.equal(plaidConfig(plaid)?.base, "https://sandbox.plaid.com");
  assert.equal(plaidConfig({ ...plaid, PLAID_ENV: "production" })?.base, "https://production.plaid.com");
  assert.equal(plaidConfig({ ...plaid, PLAID_SECRET: "" }), null);
});

test("the return address prefers the configured public URL", () => {
  const request = new Request("http://internal:3000/api/pay/stripe/connect");
  assert.equal(appOrigin(request, {}), "http://internal:3000");
  assert.equal(appOrigin(request, { DAYBOOK_PUBLIC_URL: "https://sortlight.example.com/app" }), "https://sortlight.example.com");
});

test("a pay link request carries an amount, a job reference, and the work, nothing about the client", () => {
  assert.deepEqual(cleanPayRequest({ provider: "stripe", ref: "job-1:deposit", cents: 64500, label: "  Deposit,   The Reset " }), {
    provider: "stripe",
    ref: "job-1:deposit",
    cents: 64500,
    label: "Deposit, The Reset",
  });
  const extra = cleanPayRequest({ provider: "square", ref: "job-1", cents: 1000, label: "The Reset", email: "sam@example.com", clientName: "Sam" });
  assert.deepEqual(Object.keys(extra).sort(), ["cents", "label", "provider", "ref"]);
  assert.ok("error" in cleanPayRequest({ provider: "chime", ref: "job-1", cents: 1000, label: "x" }));
  assert.ok("error" in cleanPayRequest({ provider: "stripe", ref: "job 1 <script>", cents: 1000, label: "x" }));
  assert.ok("error" in cleanPayRequest({ provider: "stripe", ref: "job-1", cents: 50, label: "x" }));
  assert.ok("error" in cleanPayRequest({ provider: "stripe", ref: "job-1", cents: 1000, label: "" }));
});

test("the phone keeps only the safe account fields", () => {
  const status = cleanStatus({
    available: { stripe: true, square: "yes" },
    accounts: [
      { provider: "stripe", state: "connected", label: "Neatly Nash", detail: "", connectedAt: "2026-12-07T00:00:00.000Z", token: "sk_live_x" },
      { provider: "square", state: "error", label: "Neatly Nash", detail: "Square asked to sign in again." },
      { provider: "paypal", state: "connected" },
    ],
  });
  assert.deepEqual(status.available, { stripe: true, square: false, plaid: false });
  assert.equal(status.accounts.length, 2);
  assert.equal("token" in status.accounts[0], false);
  assert.equal(connectedAccount(status, "stripe")?.label, "Neatly Nash");
  assert.equal(connectedAccount(status, "square"), null);
});
