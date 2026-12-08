import assert from "node:assert/strict";
import test from "node:test";
import { bankDeposits, cleanDeposits, depositSource, matchDeposits, type BankDeposit } from "./bank.ts";
import { ProviderError, type Fetcher } from "./connectors.ts";
import { plaidDeposits, plaidExchange, plaidLinkToken, plaidUserId } from "./plaid.ts";

const today = "2026-12-07";
const plaid = { clientId: "client-1", secret: "secret-1", base: "https://sandbox.plaid.com" };

function fake(replies: Array<{ status?: number; body: unknown }>) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body ?? "{}")) });
    const reply = replies.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as Fetcher;
  return { fetcher, calls };
}

test("only money that came in, settled, in dollars, in the last 45 days is kept", () => {
  const deposits = bankDeposits(
    [
      { transaction_id: "t1", amount: -645, date: "2026-12-05", name: "VENMO CASHOUT", merchant_name: null, iso_currency_code: "USD" },
      { transaction_id: "t2", amount: 42.1, date: "2026-12-05", name: "THE CONTAINER STORE", iso_currency_code: "USD" },
      { transaction_id: "t3", amount: -100, date: "2026-12-06", pending: true, name: "Zelle from Sam" },
      { transaction_id: "t4", amount: -1290.5, date: "2026-12-01", name: "STRIPE TRANSFER ST-ABC", iso_currency_code: "USD" },
      { transaction_id: "t5", amount: -50, date: "2026-09-01", name: "Old deposit" },
      { transaction_id: "t6", amount: -80, date: "2026-12-02", name: "Transfer", iso_currency_code: "CAD" },
      { transaction_id: "t1", amount: -645, date: "2026-12-05", name: "VENMO CASHOUT" },
    ],
    today,
  );
  assert.deepEqual(deposits, [
    { id: "t1", date: "2026-12-05", cents: 64500, source: "Venmo" },
    { id: "t4", date: "2026-12-01", cents: 129050, source: "Stripe payout" },
  ]);
  assert.doesNotMatch(JSON.stringify(deposits), /CONTAINER|ST-ABC|CASHOUT/);
});

test("a deposit names where it came from without the bank's description", () => {
  assert.equal(depositSource("SQ *NEATLY NASH"), "Square payout");
  assert.equal(depositSource("Cash App*Sam"), "Cash App");
  assert.equal(depositSource("CHIME PAY ANYONE"), "Chime");
  assert.equal(depositSource("Mobile check deposit"), "Deposit");
});

test("a deposit matches the one open job with that exact amount", () => {
  const jobs = [
    { id: "a", clientName: "Sam Reyes", status: "quoted", totalCents: 129000 },
    { id: "b", clientName: "Ann Lee", status: "done", totalCents: 60000, depositOn: null },
    { id: "c", clientName: "Mia Park", status: "booked", totalCents: 90000, depositOn: "2026-11-20" },
    { id: "d", clientName: "Joy Kim", status: "done", totalCents: 60000, paidOn: "2026-12-01" },
  ];
  const deposits: BankDeposit[] = [
    { id: "t1", date: "2026-12-05", cents: 64500, source: "Venmo" },
    { id: "t2", date: "2026-12-04", cents: 60000, source: "Zelle" },
    { id: "t3", date: "2026-12-03", cents: 45000, source: "Chime" },
    { id: "t4", date: "2026-12-02", cents: 211000, source: "Stripe payout" },
  ];
  const matches = matchDeposits(jobs, deposits);
  assert.deepEqual(
    matches.map((item) => [item.deposit.id, item.jobId, item.kind]),
    [
      ["t1", "a", "deposit"],
      ["t2", "b", "paid"],
      ["t3", "c", "paid"],
    ],
  );
});

test("two open jobs with the same amount are not guessed between", () => {
  const jobs = [
    { id: "a", clientName: "Sam", status: "done", totalCents: 60000 },
    { id: "b", clientName: "Ann", status: "done", totalCents: 60000 },
  ];
  assert.deepEqual(matchDeposits(jobs, [{ id: "t", date: today, cents: 60000, source: "Deposit" }]), []);
});

test("the phone keeps only the four deposit fields", () => {
  assert.deepEqual(cleanDeposits([{ id: "t1", date: "2026-12-05", cents: 64500, source: "Venmo", name: "VENMO CASHOUT" }, { id: 3 }]), [
    { id: "t1", date: "2026-12-05", cents: 64500, source: "Venmo" },
  ]);
});

test("Plaid Link asks for transactions only, with a hashed user id", async () => {
  const { fetcher, calls } = fake([{ body: { link_token: "link-sandbox-1" } }]);
  assert.equal(await plaidLinkToken(plaid, "user-1", fetcher), "link-sandbox-1");
  assert.equal(calls[0].url, "https://sandbox.plaid.com/link/token/create");
  assert.deepEqual(calls[0].body.products, ["transactions"]);
  assert.deepEqual(calls[0].body.transactions, { days_requested: 60 });
  assert.equal((calls[0].body.user as { client_user_id: string }).client_user_id, plaidUserId("user-1"));
  assert.doesNotMatch(JSON.stringify(calls[0].body), /user-1/);
});

test("the public token becomes an access token on the server", async () => {
  const { fetcher, calls } = fake([{ body: { access_token: "access-sandbox-1", item_id: "item-1" } }]);
  assert.deepEqual(await plaidExchange(plaid, "public-sandbox-abc", fetcher), { access: "access-sandbox-1", itemId: "item-1" });
  assert.equal(calls[0].url, "https://sandbox.plaid.com/item/public_token/exchange");
});

test("deposits page through transactions/sync and a login error asks her to reconnect", async () => {
  const { fetcher, calls } = fake([
    { body: { added: [{ transaction_id: "t1", amount: -645, date: "2026-12-05", name: "Venmo" }], has_more: true, next_cursor: "c1" } },
    { body: { added: [{ transaction_id: "t2", amount: 20, date: "2026-12-05", name: "Coffee" }], has_more: false, next_cursor: "c2" } },
  ]);
  const result = await plaidDeposits(plaid, "access-sandbox-1", today, fetcher);
  assert.equal(result.ready, true);
  assert.deepEqual(result.deposits, [{ id: "t1", date: "2026-12-05", cents: 64500, source: "Venmo" }]);
  assert.equal(calls[1].body.cursor, "c1");
  const waiting = fake([{ body: { added: [], has_more: false, next_cursor: "", transactions_update_status: "NOT_READY" } }]);
  assert.equal((await plaidDeposits(plaid, "a", today, waiting.fetcher)).ready, false);
  const login = fake([{ status: 400, body: { error_code: "ITEM_LOGIN_REQUIRED" } }]);
  await assert.rejects(plaidDeposits(plaid, "a", today, login.fetcher), (error: unknown) => error instanceof ProviderError && error.attention);
});
