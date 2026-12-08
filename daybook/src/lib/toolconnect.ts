// Server only. Each tool signs in on the provider's own site, or Quo checks an API key.
// The phone never sees the token. A provider with no public API is not in this file.

import { createHash, randomBytes } from "node:crypto";
import { ProviderError, type Fetcher } from "./connectors";
import { PRODUCT_NAME } from "./product";
import type { ClientConfig } from "./toolconfig";
import { ORGANIZER_TOOLS, type ToolId } from "./tools";

export type ToolFinished = {
  externalAccountId: string;
  label: string;
  settings: Record<string, string>;
  token: { access: string; refresh: string } | { key: string };
  tokenExpiresAt: string | null;
};

export type FinishInput = {
  code: string;
  redirect: string;
  verifier: string;
  realmId: string;
};

const PKCE = new Set<ToolId>(["calendly", "jobber", "honeybook"]);
const QUO_VERSION = "2026-03-30";
const GUSTO_VERSION = "2026-12-01";
const JOBBER_VERSION = "2025-04-16";

export function toolUsesPkce(id: ToolId): boolean {
  return PKCE.has(id);
}

export function newVerifier(): string {
  return randomBytes(32).toString("base64url");
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** An authorization code, including the slash Google puts in one. Nothing else. */
export function cleanAuthCode(value: string): string | null {
  if (value.length < 1 || value.length > 2048) return null;
  return /^[A-Za-z0-9._~+/-]+$/.test(value) ? value : null;
}

export function unpackOauthCookie(value: string): { nonce: string; verifier: string } {
  const dot = value.indexOf(".");
  if (dot === -1) return { nonce: value, verifier: "" };
  return { nonce: value.slice(0, dot), verifier: value.slice(dot + 1) };
}

export function authorizeTool(id: ToolId, config: ClientConfig, state: string, redirect: string, challenge: string): string {
  if (id === "trello") return trelloAuthorize(config, state, redirect);
  if (id === "checkr") return checkrAuthorize(config, state);
  const url = new URL(authorizeBase(id, config));
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirect);
  url.searchParams.set("state", state);
  const scope = scopeFor(id);
  if (scope) url.searchParams.set("scope", scope);
  if (challenge) {
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "S256");
  }
  for (const [key, value] of Object.entries(extraAuthorize(id))) url.searchParams.set(key, value);
  return url.toString();
}

export async function finishTool(id: ToolId, config: ClientConfig, input: FinishInput, fetcher: Fetcher = fetch): Promise<ToolFinished> {
  if (toolUsesPkce(id) && input.verifier === "") throw new ProviderError(`${nameOf(id)} didn't finish. Try again.`, true);
  switch (id) {
    case "quickbooks":
      return finishQuickBooks(config, input, fetcher);
    case "xero":
      return finishXero(config, input, fetcher);
    case "gmail":
    case "google-calendar":
    case "google-drive":
    case "google-forms":
    case "google-business":
    case "google-ads":
      return finishGoogle(id, config, input, fetcher);
    case "outlook":
    case "outlook-calendar":
      return finishMicrosoft(id, config, input, fetcher);
    case "paypal":
      return finishPayPal(config, input, fetcher);
    case "honeybook":
      return finishHoneyBook(config, input, fetcher);
    case "jobber":
      return finishJobber(config, input, fetcher);
    case "docusign":
      return finishDocuSign(config, input, fetcher);
    case "calendly":
      return finishCalendly(config, input, fetcher);
    case "checkr":
      return finishCheckr(config, input, fetcher);
    case "squarespace":
      return finishSquarespace(config, input, fetcher);
    case "gusto":
      return finishGusto(config, input, fetcher);
    default:
      throw new ProviderError("That account isn't set up on this server.", false);
  }
}

export async function connectQuo(key: string, fetcher: Fetcher = fetch): Promise<ToolFinished> {
  const trimmed = key.trim();
  if (trimmed.length < 8 || trimmed.length > 400 || /\s/.test(trimmed)) {
    throw new ProviderError("That Quo key didn't read. Copy it again from Quo.", true);
  }
  const response = await fetcher("https://api.quo.com/phone-numbers?limit=10", {
    headers: { Authorization: trimmed, "Quo-Api-Version": QUO_VERSION, accept: "application/json" },
  });
  const body = (await response.json().catch(() => null)) as { data?: Array<Record<string, unknown>> } | null;
  if (!response.ok || !body) {
    throw new ProviderError(response.status === 401 || response.status === 403 ? "That Quo key was refused." : "Quo didn't answer. Try again.", response.status === 401 || response.status === 403);
  }
  const first = body.data?.[0];
  const formatted = typeof first?.formattedNumber === "string" ? first.formattedNumber : "";
  const phone = typeof first?.phoneNumber === "string" && /^\+[1-9]\d{1,14}$/.test(first.phoneNumber) ? first.phoneNumber : "";
  const id = typeof first?.id === "string" && /^PN[A-Za-z0-9]+$/.test(first.id) ? first.id : "quo";
  return {
    externalAccountId: id,
    label: labelOf(formatted || phone, "Quo"),
    settings: phone ? { phone } : {},
    token: { key: trimmed },
    tokenExpiresAt: null,
  };
}

export async function connectTrello(config: ClientConfig, token: string, fetcher: Fetcher = fetch): Promise<ToolFinished> {
  if (!/^[A-Za-z0-9]{10,200}$/.test(token)) throw new ProviderError("Trello didn't finish. Try again.", true);
  const url = new URL("https://api.trello.com/1/members/me");
  url.searchParams.set("fields", "fullName,username");
  url.searchParams.set("key", config.clientId);
  url.searchParams.set("token", token);
  const body = await getJson<Record<string, unknown>>(url.toString(), "", {}, fetcher, "Trello");
  const id = typeof body.id === "string" && /^[a-f0-9]{8,32}$/i.test(body.id) ? body.id : "";
  if (!id) throw new ProviderError("Trello didn't say which account connected.", true);
  return {
    externalAccountId: id,
    label: labelOf(body.fullName || body.username, "Trello"),
    settings: {},
    token: { access: token, refresh: "" },
    tokenExpiresAt: null,
  };
}

export async function disconnectTool(id: ToolId, config: ClientConfig | null, token: unknown, fetcher: Fetcher = fetch): Promise<void> {
  if (!config) return;
  const access = tokenField(token, "access") || tokenField(token, "key");
  const refresh = tokenField(token, "refresh");
  if (id === "trello" && access) {
    const url = `https://api.trello.com/1/tokens/${encodeURIComponent(access)}?key=${encodeURIComponent(config.clientId)}&token=${encodeURIComponent(access)}`;
    await expectOk(fetcher, url, { method: "DELETE" }, "Trello", [404]);
    return;
  }
  const revoke = refresh || access;
  if (!revoke) return;
  if (id === "quickbooks") {
    await expectOk(
      fetcher,
      "https://developer.api.intuit.com/v2/oauth2/tokens/revoke",
      { method: "POST", headers: { authorization: basic(config), "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ token: revoke }) },
      "QuickBooks Online",
      [400, 401],
    );
  } else if (id === "xero") {
    await expectOk(
      fetcher,
      "https://identity.xero.com/connect/revocation",
      { method: "POST", headers: { authorization: basic(config), "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: revoke }).toString() },
      "Xero",
      [400, 401],
    );
  } else if (isGoogle(id)) {
    await expectOk(
      fetcher,
      "https://oauth2.googleapis.com/revoke",
      { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: revoke }).toString() },
      "Google",
      [400],
    );
  } else if (id === "honeybook") {
    await expectOk(
      fetcher,
      "https://oauth.honeybook.com/oauth2/revoke",
      {
        method: "POST",
        headers: { authorization: basic(config), "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: revoke }).toString(),
      },
      "HoneyBook",
      [400, 401],
    );
  }
}

export function callbackPath(id: ToolId): string {
  return `/api/tools/${id}/callback`;
}

function trelloAuthorize(config: ClientConfig, state: string, redirect: string): string {
  const back = new URL(redirect);
  back.searchParams.set("state", state);
  const url = new URL("https://trello.com/1/authorize");
  url.searchParams.set("expiration", "never");
  url.searchParams.set("name", PRODUCT_NAME);
  url.searchParams.set("scope", "read");
  url.searchParams.set("response_type", "token");
  url.searchParams.set("key", config.clientId);
  url.searchParams.set("return_url", back.toString());
  url.searchParams.set("callback_method", "fragment");
  return url.toString();
}

function checkrAuthorize(config: ClientConfig, state: string): string {
  const url = new URL(`https://partners.checkr.com/authorize/${encodeURIComponent(config.clientId)}/signin`);
  url.searchParams.set("scope", "read_write");
  url.searchParams.set("state", state);
  return url.toString();
}

function authorizeBase(id: ToolId, config: ClientConfig): string {
  switch (id) {
    case "quickbooks":
      return "https://appcenter.intuit.com/connect/oauth2";
    case "xero":
      return "https://login.xero.com/identity/connect/authorize";
    case "gmail":
    case "google-calendar":
    case "google-drive":
    case "google-forms":
    case "google-business":
    case "google-ads":
      return "https://accounts.google.com/o/oauth2/v2/auth";
    case "outlook":
    case "outlook-calendar":
      return "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
    case "paypal":
      return config.base.includes("sandbox") ? "https://www.sandbox.paypal.com/signin/authorize" : "https://www.paypal.com/signin/authorize";
    case "honeybook":
      return "https://oauth.honeybook.com/oauth2/auth";
    case "jobber":
      return "https://api.getjobber.com/api/oauth/authorize";
    case "docusign":
      return `${config.base}/oauth/auth`;
    case "calendly":
      return "https://auth.calendly.com/oauth/authorize";
    case "squarespace":
      return "https://login.squarespace.com/api/1/login/oauth/provider/authorize";
    case "gusto":
      return `${config.base}/oauth/authorize`;
    default:
      return "";
  }
}

function scopeFor(id: ToolId): string {
  switch (id) {
    case "quickbooks":
      return "com.intuit.quickbooks.accounting";
    case "xero":
      return "openid profile email accounting.transactions offline_access";
    case "gmail":
      return "openid email https://www.googleapis.com/auth/gmail.send";
    case "google-calendar":
      return "openid email https://www.googleapis.com/auth/calendar.calendarlist.readonly";
    case "google-drive":
      return "openid email https://www.googleapis.com/auth/drive.metadata.readonly";
    case "google-forms":
      return "openid email https://www.googleapis.com/auth/forms.body.readonly";
    case "google-business":
      return "openid email https://www.googleapis.com/auth/business.manage";
    case "google-ads":
      return "openid email https://www.googleapis.com/auth/adwords";
    case "outlook":
      return "offline_access openid profile email https://graph.microsoft.com/Mail.Send";
    case "outlook-calendar":
      return "offline_access openid profile email https://graph.microsoft.com/Calendars.Read";
    case "paypal":
      return "openid email";
    case "honeybook":
      return "projects.read offline_access";
    case "docusign":
      return "signature";
    case "squarespace":
      return "website.orders.read";
    default:
      return "";
  }
}

function extraAuthorize(id: ToolId): Record<string, string> {
  if (isGoogle(id)) return { access_type: "offline", prompt: "consent" };
  if (id === "outlook" || id === "outlook-calendar") return { prompt: "consent" };
  if (id === "squarespace") return { access_type: "offline" };
  return {};
}

async function finishQuickBooks(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  if (!/^\d{1,20}$/.test(input.realmId)) throw new ProviderError("QuickBooks didn't say which company.", true);
  const grant = await exchange(config, "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer", "basic", input, "QuickBooks Online", fetcher);
  requireRefresh(grant, "QuickBooks Online");
  const info = await getJson<{ CompanyInfo?: { CompanyName?: string } }>(
    `${config.base}/v3/company/${input.realmId}/companyinfo/${input.realmId}`,
    grant.access,
    { accept: "application/json" },
    fetcher,
    "QuickBooks Online",
  );
  return done(input.realmId, labelOf(info.CompanyInfo?.CompanyName, "QuickBooks Online"), {}, grant);
}

async function finishXero(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://identity.xero.com/connect/token", "basic", input, "Xero", fetcher);
  requireRefresh(grant, "Xero");
  const rows = await getJson<Array<{ tenantId?: string; tenantName?: string }>>("https://api.xero.com/connections", grant.access, { accept: "application/json" }, fetcher, "Xero");
  const tenant = Array.isArray(rows) ? rows.find((row) => typeof row.tenantId === "string" && row.tenantId !== "") : undefined;
  if (!tenant?.tenantId) throw new ProviderError("Xero didn't include a company.", true);
  return done(tenant.tenantId, labelOf(tenant.tenantName, "Xero"), { tenantId: tenant.tenantId }, grant);
}

async function finishGoogle(id: ToolId, config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://oauth2.googleapis.com/token", "form", input, "Google", fetcher);
  requireRefresh(grant, "Google");
  const needed = scopeFor(id)
    .split(" ")
    .filter((item) => item.startsWith("https://"));
  if (!hasScopes(grant.scope, needed)) throw new ProviderError("Google didn't grant the access this connection needs.", true);
  if (id === "google-calendar") {
    const calendar = await getJson<{ summary?: string; id?: string }>(
      "https://www.googleapis.com/calendar/v3/users/me/calendarList/primary",
      grant.access,
      { accept: "application/json" },
      fetcher,
      "Google",
    );
    return done(labelOf(calendar.id, "primary"), labelOf(calendar.summary, "Google Calendar"), {}, grant);
  }
  if (id === "google-drive") {
    const about = await getJson<{ user?: { emailAddress?: string; displayName?: string } }>(
      "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)",
      grant.access,
      { accept: "application/json" },
      fetcher,
      "Google",
    );
    return done(labelOf(about.user?.emailAddress, "drive"), labelOf(about.user?.displayName || about.user?.emailAddress, "Google Drive"), {}, grant);
  }
  if (id === "google-business") {
    const accounts = await getJson<{ accounts?: Array<{ accountName?: string; name?: string }> }>(
      "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
      grant.access,
      { accept: "application/json" },
      fetcher,
      "Google Business Profile",
    );
    const account = accounts.accounts?.[0];
    const external = typeof account?.name === "string" && /^accounts\/\d+$/.test(account.name) ? account.name : "google-business";
    return done(external, labelOf(account?.accountName, "Google Business Profile"), {}, grant);
  }
  const who = await googleUser(grant.access, fetcher);
  const fallback = id === "gmail" ? "Gmail" : id === "google-forms" ? "Google Forms" : "Google Ads";
  return done(who.id, labelOf(who.email || who.name, fallback), {}, grant);
}

async function finishMicrosoft(id: ToolId, config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://login.microsoftonline.com/common/oauth2/v2.0/token", "form", input, "Microsoft", fetcher);
  requireRefresh(grant, "Microsoft");
  const needed = id === "outlook" ? "Mail.Send" : "Calendars.Read";
  if (!hasScopes(grant.scope, [needed])) throw new ProviderError("Microsoft didn't grant the access this connection needs.", true);
  const me = await getJson<{ id?: string; displayName?: string; mail?: string; userPrincipalName?: string }>(
    "https://graph.microsoft.com/v1.0/me?$select=id,displayName,mail,userPrincipalName",
    grant.access,
    { accept: "application/json" },
    fetcher,
    "Microsoft",
  );
  const external = typeof me.id === "string" && /^[A-Za-z0-9-]{8,80}$/.test(me.id) ? me.id : id;
  return done(external, labelOf(me.mail || me.userPrincipalName || me.displayName, id === "outlook" ? "Outlook" : "Outlook Calendar"), {}, grant);
}

async function finishPayPal(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, `${config.base}/v1/oauth2/token`, "basic", input, "PayPal", fetcher);
  requireRefresh(grant, "PayPal");
  const who = await getJson<{ user_id?: string; name?: string; emails?: Array<{ value?: string }> }>(
    `${config.base}/v1/identity/oauth2/userinfo?schema=paypalv1.1`,
    grant.access,
    { accept: "application/json" },
    fetcher,
    "PayPal",
  );
  const email = who.emails?.find((item) => typeof item.value === "string")?.value;
  const external = typeof who.user_id === "string" && /^[A-Za-z0-9_-]{4,80}$/.test(who.user_id) ? who.user_id : "paypal";
  return done(external, labelOf(who.name || email, "PayPal"), {}, grant);
}

async function finishHoneyBook(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://oauth.honeybook.com/oauth2/token", "form", input, "HoneyBook", fetcher);
  requireRefresh(grant, "HoneyBook");
  const who = await getJson<{ sub?: string; name?: string; email?: string }>("https://oauth.honeybook.com/userinfo", grant.access, { accept: "application/json" }, fetcher, "HoneyBook");
  const external = typeof who.sub === "string" && who.sub.length > 0 && who.sub.length <= 120 ? who.sub : "honeybook";
  return done(external, labelOf(who.name || who.email, "HoneyBook"), {}, grant);
}

async function finishJobber(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://api.getjobber.com/api/oauth/token", "form", input, "Jobber", fetcher);
  requireRefresh(grant, "Jobber");
  const body = await getJson<{ data?: { account?: { id?: string; name?: string } }; errors?: unknown[] }>(
    "https://api.getjobber.com/api/graphql",
    grant.access,
    { accept: "application/json", "content-type": "application/json", "x-jobber-graphql-version": JOBBER_VERSION },
    fetcher,
    "Jobber",
    JSON.stringify({ query: "{ account { id name } }" }),
  );
  const account = body.data?.account;
  if (!account?.id || (body.errors && body.errors.length > 0 && !account.name)) throw new ProviderError("Jobber didn't say which account connected.", true);
  return done(String(account.id).slice(0, 80), labelOf(account.name, "Jobber"), {}, grant);
}

async function finishDocuSign(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, `${config.base}/oauth/token`, "basic", input, "DocuSign", fetcher);
  requireRefresh(grant, "DocuSign");
  const who = await getJson<{ sub?: string; name?: string; email?: string; accounts?: Array<{ account_id?: string; account_name?: string; is_default?: boolean; base_uri?: string }> }>(
    `${config.base}/oauth/userinfo`,
    grant.access,
    { accept: "application/json" },
    fetcher,
    "DocuSign",
  );
  const account = who.accounts?.find((item) => item.is_default) ?? who.accounts?.[0];
  const external = typeof account?.account_id === "string" && /^[A-Za-z0-9-]{8,80}$/.test(account.account_id) ? account.account_id : "docusign";
  const base = typeof account?.base_uri === "string" && /^https:\/\/[a-z0-9.-]+\.docusign\.(net|com)$/i.test(account.base_uri) ? account.base_uri : "";
  return done(external, labelOf(account?.account_name || who.name || who.email, "DocuSign"), base ? { base } : {}, grant);
}

async function finishCalendly(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://auth.calendly.com/oauth/token", "form", input, "Calendly", fetcher);
  requireRefresh(grant, "Calendly");
  const body = await getJson<{ resource?: { uri?: string; name?: string; email?: string } }>("https://api.calendly.com/users/me", grant.access, { accept: "application/json" }, fetcher, "Calendly");
  const uri = body.resource?.uri ?? "";
  const external = /^https:\/\/api\.calendly\.com\/users\/[A-Za-z0-9_-]+$/.test(uri) ? uri : "calendly";
  return done(external, labelOf(body.resource?.name || body.resource?.email, "Calendly"), {}, grant);
}

async function finishCheckr(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://api.checkr.com/oauth/tokens", "form", input, "Checkr", fetcher, {
    refreshOptional: true,
    body: { client_id: config.clientId, client_secret: config.clientSecret, code: input.code },
  });
  const account = typeof grant.raw.checkr_account_id === "string" && /^[A-Za-z0-9]{8,40}$/.test(grant.raw.checkr_account_id) ? grant.raw.checkr_account_id : "";
  if (!account) throw new ProviderError("Checkr didn't say which account connected.", true);
  return done(account, "Checkr", {}, grant);
}

async function finishSquarespace(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, "https://login.squarespace.com/api/1/login/oauth/provider/tokens", "json", input, "Squarespace", fetcher);
  requireRefresh(grant, "Squarespace");
  const site = await getJson<{ id?: string; title?: string }>(
    "https://api.squarespace.com/1.0/authorization/website",
    grant.access,
    { accept: "application/json", "user-agent": PRODUCT_NAME },
    fetcher,
    "Squarespace",
  );
  const external = typeof site.id === "string" && /^[A-Za-z0-9_-]{4,80}$/.test(site.id) ? site.id : "squarespace";
  return done(external, labelOf(site.title, "Squarespace"), {}, grant);
}

async function finishGusto(config: ClientConfig, input: FinishInput, fetcher: Fetcher): Promise<ToolFinished> {
  const grant = await exchange(config, `${config.base}/oauth/token`, "json", input, "Gusto", fetcher);
  requireRefresh(grant, "Gusto");
  const info = await getJson<{ resource?: { type?: string; uuid?: string } }>(
    `${config.base}/v1/token_info`,
    grant.access,
    { accept: "application/json", "x-gusto-api-version": GUSTO_VERSION },
    fetcher,
    "Gusto",
  );
  const uuid = info.resource?.type === "Company" && typeof info.resource.uuid === "string" ? info.resource.uuid : "";
  if (!/^[A-Za-z0-9-]{8,80}$/.test(uuid)) throw new ProviderError("Gusto didn't include a company.", true);
  const company = await getJson<{ name?: string }>(`${config.base}/v1/companies/${uuid}`, grant.access, { accept: "application/json", "x-gusto-api-version": GUSTO_VERSION }, fetcher, "Gusto").catch(() => null);
  return done(uuid, labelOf(company?.name, "Gusto"), { company: uuid }, grant);
}

type Grant = { access: string; refresh: string; expiresAt: string | null; scope: string; raw: Record<string, unknown> };

async function exchange(
  config: ClientConfig,
  url: string,
  style: "basic" | "form" | "json",
  input: FinishInput,
  name: string,
  fetcher: Fetcher,
  options: { refreshOptional?: boolean; body?: Record<string, string> } = {},
): Promise<Grant> {
  const fields: Record<string, string> = options.body ?? { grant_type: "authorization_code", code: input.code, redirect_uri: input.redirect };
  if (!options.body && input.verifier) fields.code_verifier = input.verifier;
  if (!options.body && style !== "basic") {
    fields.client_id = config.clientId;
    fields.client_secret = config.clientSecret;
  }
  const response = await fetcher(url, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": style === "json" ? "application/json" : "application/x-www-form-urlencoded",
      ...(style === "basic" ? { authorization: basic(config) } : {}),
    },
    body: style === "json" ? JSON.stringify(fields) : new URLSearchParams(fields).toString(),
  });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const access = typeof body?.access_token === "string" ? body.access_token : "";
  if (!response.ok || !access) {
    const attention = response.status >= 400 && response.status < 500;
    throw new ProviderError(attention ? `${name} asked to connect again.` : `${name} didn't answer. Try again.`, attention);
  }
  const grant: Grant = {
    access,
    refresh: typeof body?.refresh_token === "string" ? body.refresh_token : "",
    expiresAt: expiry(body),
    scope: typeof body?.scope === "string" ? body.scope : "",
    raw: body ?? {},
  };
  if (!options.refreshOptional) requireRefresh(grant, name);
  return grant;
}

async function googleUser(access: string, fetcher: Fetcher): Promise<{ id: string; email: string; name: string }> {
  const body = await getJson<{ id?: string; email?: string; name?: string }>("https://www.googleapis.com/oauth2/v2/userinfo", access, { accept: "application/json" }, fetcher, "Google");
  return { id: typeof body.id === "string" && body.id.length > 0 ? body.id.slice(0, 80) : "google", email: typeof body.email === "string" ? body.email : "", name: typeof body.name === "string" ? body.name : "" };
}

async function getJson<T>(url: string, access: string, headers: Record<string, string>, fetcher: Fetcher, name: string, body?: string): Promise<T> {
  const response = await fetcher(url, {
    method: body ? "POST" : "GET",
    headers: { ...(access ? { authorization: `Bearer ${access}` } : {}), ...headers },
    body,
  });
  const parsed = (await response.json().catch(() => null)) as T | null;
  if (response.ok && parsed) return parsed;
  const approved = response.status === 403 && name === "Google Business Profile";
  const attention = response.status === 401 || response.status === 403;
  const message = approved ? "Google hasn't approved Business Profile for this app yet." : attention ? `${name} asked to connect again.` : `${name} didn't answer. Try again.`;
  throw new ProviderError(message, attention);
}

async function expectOk(fetcher: Fetcher, url: string, init: RequestInit, name: string, forgiven: number[]): Promise<void> {
  const response = await fetcher(url, init);
  if (response.ok || forgiven.includes(response.status)) return;
  const attention = response.status >= 400 && response.status < 500;
  throw new ProviderError(attention ? `${name} asked to connect again.` : `${name} didn't let go of the account. Try again.`, attention);
}

function requireRefresh(grant: Grant, name: string): void {
  if (grant.refresh === "") throw new ProviderError(`${name} didn't give a lasting sign-in. Try again.`, true);
}

function done(externalAccountId: string, label: string, settings: Record<string, string>, grant: Grant): ToolFinished {
  return {
    externalAccountId: externalAccountId.slice(0, 200),
    label,
    settings,
    token: { access: grant.access, refresh: grant.refresh },
    tokenExpiresAt: grant.expiresAt,
  };
}

function expiry(body: Record<string, unknown> | null): string | null {
  if (!body) return null;
  if (typeof body.expires_in === "number" && Number.isFinite(body.expires_in)) return new Date(Date.now() + body.expires_in * 1000).toISOString();
  const at = body.access_token_expires_at;
  const seconds = typeof at === "number" ? at : typeof at === "string" && /^\d+(\.\d+)?$/.test(at) ? Number(at) : NaN;
  if (!Number.isFinite(seconds)) return null;
  const ms = seconds > 1e12 ? seconds : seconds * 1000;
  return new Date(ms).toISOString();
}

function hasScopes(granted: string, needed: readonly string[]): boolean {
  if (granted.trim() === "" || needed.length === 0) return false;
  const have = granted.split(/\s+/);
  return needed.every((needle) => have.some((item) => item === needle || item.endsWith(`/${needle}`)));
}

function labelOf(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const clean = value.replace(/\s+/g, " ").trim().slice(0, 120);
  return clean || fallback;
}

function basic(config: ClientConfig): string {
  return `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`;
}

function tokenField(token: unknown, field: "access" | "refresh" | "key"): string {
  if (!token || typeof token !== "object") return "";
  const value = (token as Record<string, unknown>)[field];
  return typeof value === "string" ? value : "";
}

function nameOf(id: ToolId): string {
  return ORGANIZER_TOOLS.find((tool) => tool.id === id)?.name ?? "That account";
}

function isGoogle(id: ToolId): boolean {
  return id === "gmail" || id.startsWith("google-");
}
