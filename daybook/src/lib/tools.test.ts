import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ProviderError, type Fetcher } from "./connectors.ts";
import { toolAvailability, toolConfig, toolReady } from "./toolconfig.ts";
import {
  authorizeTool,
  cleanAuthCode,
  connectQuo,
  finishTool,
  newVerifier,
  pkceChallenge,
  toolUsesPkce,
  type FinishInput,
} from "./toolconnect.ts";
import { ORGANIZER_TOOLS, cleanToolStatus, connectBanner, isToolId } from "./tools.ts";

const KEY = "11".repeat(32);

type Call = { url: string; method: string; headers: Record<string, string>; body: string };

function fake(replies: Array<{ status?: number; body: unknown }>): { fetcher: Fetcher; calls: Call[] } {
  const calls: Call[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = init?.headers;
    const flat: Record<string, string> = {};
    if (headers && typeof headers === "object" && !Array.isArray(headers)) {
      for (const [name, value] of Object.entries(headers)) flat[name] = String(value);
    }
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: flat,
      body: typeof init?.body === "string" ? init.body : "",
    });
    const reply = replies.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as Fetcher;
  return { fetcher, calls };
}

const input = (extra: Partial<FinishInput> = {}): FinishInput => ({
  code: "auth-code",
  redirect: "https://app.example/api/tools/quickbooks/callback",
  verifier: "",
  realmId: "",
  ...extra,
});

test("every new tool stays off until its keys and the token key are set", () => {
  const off = toolAvailability({});
  for (const tool of ORGANIZER_TOOLS) assert.equal(off[tool.id], false, tool.id);
  assert.equal(toolReady("quo", { DAYBOOK_TOKEN_KEY: KEY }), true);
  assert.equal(toolReady("quo", {}), false);
  assert.equal(toolConfig("quickbooks", { QUICKBOOKS_CLIENT_ID: "id", QUICKBOOKS_CLIENT_SECRET: "secret" }), null);
  assert.equal(toolConfig("quickbooks", { QUICKBOOKS_CLIENT_ID: "id", QUICKBOOKS_CLIENT_SECRET: "secret", DAYBOOK_TOKEN_KEY: KEY })?.base, "https://quickbooks.api.intuit.com");
  assert.equal(
    toolConfig("quickbooks", { QUICKBOOKS_CLIENT_ID: "id", QUICKBOOKS_CLIENT_SECRET: "secret", QUICKBOOKS_ENV: "sandbox", DAYBOOK_TOKEN_KEY: KEY })?.base,
    "https://sandbox-quickbooks.api.intuit.com",
  );
  const google = { GOOGLE_CLIENT_ID: "g", GOOGLE_CLIENT_SECRET: "s", DAYBOOK_TOKEN_KEY: KEY };
  assert.equal(toolReady("gmail", google), true);
  assert.equal(toolReady("google-ads", google), false);
  assert.equal(toolReady("google-ads", { ...google, GOOGLE_ADS_DEVELOPER_TOKEN: "dev" }), true);
  assert.equal(toolConfig("docusign", { DOCUSIGN_CLIENT_ID: "ik", DOCUSIGN_CLIENT_SECRET: "s", DOCUSIGN_ENV: "demo", DAYBOOK_TOKEN_KEY: KEY })?.base, "https://account-d.docusign.com");
  assert.equal(toolConfig("gusto", { GUSTO_CLIENT_ID: "g", GUSTO_CLIENT_SECRET: "s", GUSTO_ENV: "demo", DAYBOOK_TOKEN_KEY: KEY })?.base, "https://api.gusto-demo.com");
  assert.equal(toolConfig("paypal", { PAYPAL_CLIENT_ID: "p", PAYPAL_CLIENT_SECRET: "s", PAYPAL_ENV: "sandbox", DAYBOOK_TOKEN_KEY: KEY })?.base, "https://api-m.sandbox.paypal.com");
  assert.equal(toolReady("trello", { TRELLO_API_KEY: "key", DAYBOOK_TOKEN_KEY: KEY }), true);
  assert.equal(toolReady("trello", { DAYBOOK_TOKEN_KEY: KEY }), false);
});

test("the catalog is the tools with a public API, and the ones with none stay out", () => {
  const ids = ORGANIZER_TOOLS.map((tool) => tool.id);
  assert.deepEqual(ids, [
    "quo",
    "google-calendar",
    "outlook-calendar",
    "calendly",
    "gmail",
    "outlook",
    "paypal",
    "quickbooks",
    "xero",
    "honeybook",
    "jobber",
    "docusign",
    "google-drive",
    "google-forms",
    "trello",
    "checkr",
    "google-business",
    "squarespace",
    "google-ads",
    "gusto",
  ]);
  for (const skipped of ["grasshopper", "venmo", "stripe", "square", "plaid", "chime", "container-store", "salvation-army", "turbotax", "icloud"]) {
    assert.equal(isToolId(skipped), false, skipped);
  }
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const panel = screen.slice(screen.indexOf("function ConnectionsPanel"), screen.indexOf("function RatesPanel"));
  assert.match(panel, /section="Books"/);
  assert.match(panel, /Download the books file/);
  assert.match(panel, /section === "Phone"/);
  assert.match(panel, /Quo is the business number/);
  assert.equal(panel.includes("Grasshopper"), false);
});

test("QuickBooks sign-in asks Intuit, and the company name comes back without the token", async () => {
  const config = { clientId: "qb-id", clientSecret: "qb-secret", base: "https://quickbooks.api.intuit.com" };
  const url = new URL(authorizeTool("quickbooks", config, "state-1", "https://app.example/api/tools/quickbooks/callback", ""));
  assert.equal(url.origin + url.pathname, "https://appcenter.intuit.com/connect/oauth2");
  assert.equal(url.searchParams.get("client_id"), "qb-id");
  assert.equal(url.searchParams.get("scope"), "com.intuit.quickbooks.accounting");
  assert.equal(url.searchParams.get("state"), "state-1");
  const { fetcher, calls } = fake([
    { body: { access_token: "qb-access", refresh_token: "qb-refresh", expires_in: 3600 } },
    { body: { CompanyInfo: { CompanyName: "Neatly Nash" } } },
  ]);
  const finished = await finishTool("quickbooks", config, input({ realmId: "1234567890" }), fetcher);
  assert.equal(finished.label, "Neatly Nash");
  assert.equal(finished.externalAccountId, "1234567890");
  assert.equal("refresh" in finished.token ? finished.token.refresh : "", "qb-refresh");
  assert.equal(calls[0].url, "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer");
  assert.match(calls[0].headers.authorization ?? "", /^Basic /);
  assert.equal(calls[1].url, "https://quickbooks.api.intuit.com/v3/company/1234567890/companyinfo/1234567890");
  assert.equal(calls[1].headers.authorization, "Bearer qb-access");
  await assert.rejects(() => finishTool("quickbooks", config, input({ realmId: "nope" }), fetcher), /which company/);
});

test("Quo checks the key on its API and never treats it as a bearer token", async () => {
  const { fetcher, calls } = fake([{ body: { data: [{ id: "PNabc", phoneNumber: "+16155550100", formattedNumber: "(615) 555-0100" }] } }]);
  const finished = await connectQuo("quo-key-123456", fetcher);
  assert.equal(finished.label, "(615) 555-0100");
  assert.equal(finished.externalAccountId, "PNabc");
  assert.deepEqual(finished.settings, { phone: "+16155550100" });
  assert.deepEqual(finished.token, { key: "quo-key-123456" });
  assert.equal(calls[0].url, "https://api.quo.com/phone-numbers?limit=10");
  assert.equal(calls[0].headers.Authorization, "quo-key-123456");
  assert.equal(calls[0].headers["Quo-Api-Version"], "2026-03-30");
  assert.equal(calls[0].headers.Authorization?.startsWith("Bearer "), false);
  const refused = fake([{ status: 401, body: { title: "Unauthorized" } }]);
  await assert.rejects(() => connectQuo("quo-key-123456", refused.fetcher), (error: unknown) => error instanceof ProviderError && error.attention && /refused/.test(error.message));
});

test("Gmail sign-in asks for send, and a grant without that scope is refused", async () => {
  const config = { clientId: "google", clientSecret: "secret", base: "https://accounts.google.com" };
  const url = new URL(authorizeTool("gmail", config, "state-1", "https://app.example/cb", ""));
  assert.equal(url.searchParams.get("scope"), "openid email https://www.googleapis.com/auth/gmail.send");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("prompt"), "consent");
  const denied = fake([{ body: { access_token: "ga", refresh_token: "gr", scope: "openid email" } }]);
  await assert.rejects(() => finishTool("gmail", config, input(), denied.fetcher), /didn't grant/);
  const { fetcher, calls } = fake([
    { body: { access_token: "ga", refresh_token: "gr", scope: "openid email https://www.googleapis.com/auth/gmail.send" } },
    { body: { id: "google-user", email: "hello@neatlynash.com" } },
  ]);
  const finished = await finishTool("gmail", config, input(), fetcher);
  assert.equal(finished.label, "hello@neatlynash.com");
  assert.equal(calls[1].url, "https://www.googleapis.com/oauth2/v2/userinfo");
  assert.equal(cleanAuthCode("4/0Acode"), "4/0Acode");
  assert.equal(cleanAuthCode("code with space"), null);
});

test("Calendly, Jobber, and HoneyBook send a real PKCE challenge", () => {
  const verifier = newVerifier();
  const challenge = pkceChallenge(verifier);
  assert.equal(challenge.length, 43);
  assert.notEqual(challenge, verifier);
  for (const id of ["calendly", "jobber", "honeybook"] as const) {
    assert.equal(toolUsesPkce(id), true);
    const config = { clientId: "id", clientSecret: "secret", base: "https://example.com" };
    const url = new URL(authorizeTool(id, config, "state-1", "https://app.example/cb", challenge));
    assert.equal(url.searchParams.get("code_challenge"), challenge);
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  }
  const calendly = new URL(authorizeTool("calendly", { clientId: "cal", clientSecret: "s", base: "https://auth.calendly.com" }, "state-1", "https://app.example/cb", challenge));
  assert.equal(calendly.origin + calendly.pathname, "https://auth.calendly.com/oauth/authorize");
  const jobber = new URL(authorizeTool("jobber", { clientId: "job", clientSecret: "s", base: "https://api.getjobber.com" }, "state-1", "https://app.example/cb", challenge));
  assert.equal(jobber.origin + jobber.pathname, "https://api.getjobber.com/api/oauth/authorize");
});

test("the phone keeps the account name and drops a token that arrived in the payload", () => {
  const status = cleanToolStatus({
    available: { quickbooks: true, quo: "yes", gmail: false },
    accounts: [
      { id: "quickbooks", state: "connected", label: "Neatly Nash", detail: "", token: "refresh-secret" },
      { provider: "grasshopper", state: "connected", label: "nope" },
    ],
  });
  assert.equal(status.available.quickbooks, true);
  assert.equal(status.available.quo, false);
  assert.equal(status.available.gmail, false);
  assert.equal(status.accounts.length, 1);
  assert.equal(status.accounts[0].label, "Neatly Nash");
  assert.equal("token" in status.accounts[0], false);
  assert.equal(connectBanner("?connect=quickbooks&result=ok"), "QuickBooks Online is connected.");
  assert.equal(connectBanner("?connect=quo&result=denied"), "Quo wasn't connected.");
  assert.match(connectBanner("?connect=stripe&result=ok") ?? "", /Pay links now come from your account/);
  assert.equal(connectBanner("?connect=grasshopper&result=ok"), null);
});
