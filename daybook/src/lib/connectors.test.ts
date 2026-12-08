import assert from "node:assert/strict";
import test from "node:test";
import {
  ProviderError,
  needsRefresh,
  squareAuthorizeUrl,
  squareFinish,
  squareMint,
  squareRefresh,
  stripeAuthorizeUrl,
  stripeFinish,
  stripeMint,
  type Fetcher,
} from "./connectors.ts";
import type { PayRequest } from "./pay.ts";

type Call = { url: string; method: string; headers: Record<string, string>; body: string };

function fake(replies: Array<{ status?: number; body: unknown }>): { fetcher: Fetcher; calls: Call[] } {
  const calls: Call[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? init.body : "",
    });
    const reply = replies.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as Fetcher;
  return { fetcher, calls };
}

const stripe = { secretKey: "sk_test_platform", clientId: "ca_platform" };
const square = { appId: "sandbox-sq0idb-app", appSecret: "sandbox-sq0csb-secret", base: "https://connect.squareupsandbox.com" };
const ask: PayRequest = { provider: "stripe", ref: "job-1:deposit", cents: 64500, label: "Deposit, The Reset" };

test("Stripe Connect asks for read_write and comes back with the signed state", () => {
  const url = new URL(stripeAuthorizeUrl(stripe, "state-1", "https://app.example.com/api/pay/stripe/callback"));
  assert.equal(url.origin + url.pathname, "https://connect.stripe.com/oauth/authorize");
  assert.equal(url.searchParams.get("client_id"), "ca_platform");
  assert.equal(url.searchParams.get("scope"), "read_write");
  assert.equal(url.searchParams.get("state"), "state-1");
  assert.equal(url.searchParams.get("redirect_uri"), "https://app.example.com/api/pay/stripe/callback");
});

test("Stripe keeps only the account id; the access token is dropped", async () => {
  const { fetcher, calls } = fake([
    { body: { stripe_user_id: "acct_123", access_token: "sk_test_connected", livemode: false } },
    { body: { business_profile: { name: "Neatly Nash" }, email: "hello@neatlynash.com" } },
  ]);
  const finished = await stripeFinish(stripe, "ac_code", fetcher);
  assert.equal(finished.externalAccountId, "acct_123");
  assert.equal(finished.label, "Neatly Nash");
  assert.equal(finished.token, null);
  assert.doesNotMatch(JSON.stringify(finished), /sk_test_connected/);
  assert.equal(calls[0].url, "https://connect.stripe.com/oauth/token");
  assert.match(calls[0].body, /grant_type=authorization_code&code=ac_code/);
  assert.equal(calls[1].url, "https://api.stripe.com/v1/accounts/acct_123");
});

test("a Stripe pay link is made on her account for the amount, with no client details", async () => {
  const { fetcher, calls } = fake([{ body: { id: "plink_1", url: "https://buy.stripe.com/test_abc" } }]);
  const minted = await stripeMint(stripe, "acct_123", ask, "idem-1", fetcher);
  assert.deepEqual(minted, { url: "https://buy.stripe.com/test_abc", externalId: "plink_1" });
  assert.equal(calls[0].headers["Stripe-Account"], "acct_123");
  assert.equal(calls[0].headers["Idempotency-Key"], "idem-1");
  const form = new URLSearchParams(calls[0].body);
  assert.equal(form.get("line_items[0][price_data][unit_amount]"), "64500");
  assert.equal(form.get("line_items[0][price_data][product_data][name]"), "Deposit, The Reset");
  assert.equal(form.get("restrictions[completed_sessions][limit]"), "1");
  assert.equal(form.get("metadata[sortlight_ref]"), "job-1:deposit");
  assert.deepEqual(
    [...form.keys()].filter((name) => /email|customer|name\]$|phone|address/.test(name) && !name.includes("product_data")),
    [],
  );
});

test("a Stripe 401 means she reconnects, and a link off Stripe's host is refused", async () => {
  const denied = fake([{ status: 401, body: { error: { code: "account_invalid" } } }]);
  await assert.rejects(stripeMint(stripe, "acct_123", ask, "idem", denied.fetcher), (error: unknown) => error instanceof ProviderError && error.attention);
  const odd = fake([{ body: { id: "plink_1", url: "https://evil.example/pay" } }]);
  await assert.rejects(stripeMint(stripe, "acct_123", ask, "idem", odd.fetcher), (error: unknown) => error instanceof ProviderError && !error.attention);
});

test("Square OAuth asks only for the scopes a payment link needs", () => {
  const url = new URL(squareAuthorizeUrl(square, "state-2", "https://app.example.com/api/pay/square/callback"));
  assert.equal(url.origin, "https://connect.squareupsandbox.com");
  assert.deepEqual(url.searchParams.get("scope")?.split(" ").sort(), ["MERCHANT_PROFILE_READ", "ORDERS_READ", "ORDERS_WRITE", "PAYMENTS_WRITE"]);
  assert.equal(url.searchParams.get("session"), null);
  const live = new URL(squareAuthorizeUrl({ ...square, base: "https://connect.squareup.com" }, "s", "https://x.example/cb"));
  assert.equal(live.searchParams.get("session"), "false");
});

test("Square trades the code, picks a card-taking location, and keeps the tokens for sealing", async () => {
  const { fetcher, calls } = fake([
    { body: { access_token: "EAAA-access", refresh_token: "EQAA-refresh", merchant_id: "M1", expires_at: "2027-01-06T00:00:00Z" } },
    {
      body: {
        locations: [
          { id: "L-closed", status: "INACTIVE", capabilities: ["CREDIT_CARD_PROCESSING"] },
          { id: "L1", status: "ACTIVE", capabilities: ["CREDIT_CARD_PROCESSING"], business_name: "Neatly Nash" },
        ],
      },
    },
    { body: { merchant: { business_name: "Neatly Nash LLC" } } },
  ]);
  const finished = await squareFinish(square, "sq0cgp-code", "https://app.example.com/api/pay/square/callback", fetcher);
  assert.equal(finished.externalAccountId, "M1");
  assert.equal(finished.label, "Neatly Nash LLC");
  assert.deepEqual(finished.settings, { locationId: "L1" });
  assert.deepEqual(finished.token, { access: "EAAA-access", refresh: "EQAA-refresh" });
  assert.equal(JSON.parse(calls[0].body).grant_type, "authorization_code");
  assert.equal(calls[1].headers.authorization, "Bearer EAAA-access");
});

test("a Square quick pay link carries the amount, the work, and the job reference only", async () => {
  const { fetcher, calls } = fake([{ body: { payment_link: { id: "PL1", url: "https://sandbox.square.link/u/abc" } } }]);
  const minted = await squareMint(square, { access: "EAAA-access", refresh: "r" }, "L1", { ...ask, provider: "square" }, "idem-2", fetcher);
  assert.equal(minted.url, "https://sandbox.square.link/u/abc");
  const body = JSON.parse(calls[0].body);
  assert.deepEqual(body.quick_pay, { name: "Deposit, The Reset", price_money: { amount: 64500, currency: "USD" }, location_id: "L1" });
  assert.equal(body.idempotency_key, "idem-2");
  assert.equal(body.pre_populated_data, undefined);
  assert.equal(body.payment_note, "Neatly OS job-1:deposit");
});

test("Square refreshes a token close to expiring and keeps the old refresh token if none comes back", async () => {
  const now = Date.UTC(2026, 11, 7);
  assert.equal(needsRefresh("2026-12-08T00:00:00Z", now), true);
  assert.equal(needsRefresh("2027-01-06T00:00:00Z", now), false);
  assert.equal(needsRefresh(null, now), false);
  const { fetcher } = fake([{ body: { access_token: "EAAA-new", merchant_id: "M1", expires_at: "2027-02-01T00:00:00Z" } }]);
  const fresh = await squareRefresh(square, { access: "old", refresh: "EQAA-refresh" }, fetcher);
  assert.deepEqual(fresh.token, { access: "EAAA-new", refresh: "EQAA-refresh" });
  const failed = fake([{ status: 401, body: { errors: [] } }]);
  await assert.rejects(squareRefresh(square, { access: "old", refresh: "bad" }, failed.fetcher), (error: unknown) => error instanceof ProviderError && error.attention);
});
