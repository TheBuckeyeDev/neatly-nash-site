// Server only. Stripe Connect and Square OAuth, each with the same shape: an authorize
// URL, a finish that trades the code, a disconnect that revokes the grant, and a mint
// that makes one pay link for an amount. Only the amount, the work, and an opaque job
// reference are sent. The client's name, email, phone, and address never are.

import type { PayProvider, PayRequest } from "./pay";
import type { SquareConfig, StripeConfig } from "./payconfig";
import { PRODUCT_NAME } from "./product";

export type Fetcher = typeof fetch;

export type Finished = {
  externalAccountId: string;
  label: string;
  settings: Record<string, string>;
  token: unknown;
  tokenExpiresAt: string | null;
};

export type Minted = { url: string; externalId: string };

export type SquareToken = { access: string; refresh: string };

/** attention means she has to reconnect; otherwise the provider had a passing problem. */
export class ProviderError extends Error {
  attention: boolean;
  constructor(message: string, attention: boolean) {
    super(message);
    this.attention = attention;
  }
}

const SQUARE_VERSION = "2026-11-18";
const SQUARE_SCOPES = ["MERCHANT_PROFILE_READ", "ORDERS_READ", "ORDERS_WRITE", "PAYMENTS_WRITE"];

export const PROVIDER_NAMES: Record<PayProvider, string> = { stripe: "Stripe", square: "Square" };

export function stripeAuthorizeUrl(config: StripeConfig, state: string, redirectUri: string): string {
  const url = new URL("https://connect.stripe.com/oauth/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("scope", "read_write");
  url.searchParams.set("state", state);
  url.searchParams.set("redirect_uri", redirectUri);
  return url.toString();
}

/** Stripe returns an access token too. It is dropped: the platform key and Stripe-Account act for her. */
export async function stripeFinish(config: StripeConfig, code: string, fetcher: Fetcher = fetch): Promise<Finished> {
  const grant = await stripeCall<{ stripe_user_id?: string; livemode?: boolean }>(
    config,
    "https://connect.stripe.com/oauth/token",
    { grant_type: "authorization_code", code },
    null,
    fetcher,
  );
  const account = typeof grant.stripe_user_id === "string" ? grant.stripe_user_id : "";
  if (!/^acct_[A-Za-z0-9]+$/.test(account)) throw new ProviderError("Stripe didn't say which account connected.", true);
  const profile = await stripeCall<{
    email?: string | null;
    business_profile?: { name?: string | null } | null;
    settings?: { dashboard?: { display_name?: string | null } | null } | null;
  }>(config, `https://api.stripe.com/v1/accounts/${account}`, null, null, fetcher).catch(() => null);
  const label = profile?.business_profile?.name || profile?.settings?.dashboard?.display_name || profile?.email || "Stripe account";
  return {
    externalAccountId: account,
    label,
    settings: { livemode: grant.livemode ? "true" : "false" },
    token: null,
    tokenExpiresAt: null,
  };
}

export async function stripeDisconnect(config: StripeConfig, account: string, fetcher: Fetcher = fetch): Promise<void> {
  await stripeCall(config, "https://connect.stripe.com/oauth/deauthorize", { client_id: config.clientId, stripe_user_id: account }, null, fetcher);
}

export async function stripeMint(
  config: StripeConfig,
  account: string,
  request: PayRequest,
  idempotencyKey: string,
  fetcher: Fetcher = fetch,
  ownerKey = "",
): Promise<Minted> {
  const link = await stripeCall<{ id?: string; url?: string }>(
    config,
    "https://api.stripe.com/v1/payment_links",
    {
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(request.cents),
      "line_items[0][price_data][product_data][name]": request.label,
      "line_items[0][quantity]": "1",
      "restrictions[completed_sessions][limit]": "1",
      "metadata[sortlight_ref]": request.ref,
      ...(ownerKey.trim() ? { "metadata[sortlight_owner]": ownerKey.trim().slice(0, 120) } : {}),
    },
    { "Stripe-Account": account, "Idempotency-Key": idempotencyKey },
    fetcher,
  );
  return checkedLink(link.url, link.id, ["buy.stripe.com"], "Stripe");
}

export function squareAuthorizeUrl(config: SquareConfig, state: string, redirectUri: string): string {
  const url = new URL(`${config.base}/oauth2/authorize`);
  url.searchParams.set("client_id", config.appId);
  url.searchParams.set("scope", SQUARE_SCOPES.join(" "));
  url.searchParams.set("state", state);
  url.searchParams.set("redirect_uri", redirectUri);
  if (!config.base.includes("sandbox")) url.searchParams.set("session", "false");
  return url.toString();
}

export async function squareFinish(config: SquareConfig, code: string, redirectUri: string, fetcher: Fetcher = fetch): Promise<Finished> {
  const grant = await squareGrant(config, { grant_type: "authorization_code", code, redirect_uri: redirectUri }, fetcher);
  const merchant = grant.merchantId;
  const locations = await squareCall<{
    locations?: Array<{ id?: string; status?: string; capabilities?: string[]; business_name?: string }>;
  }>(config, grant.token.access, "GET", "/v2/locations", null, fetcher);
  const active = (locations.locations ?? []).filter((item) => item.status === "ACTIVE" && typeof item.id === "string");
  const location = active.find((item) => item.capabilities?.includes("CREDIT_CARD_PROCESSING")) ?? active[0];
  if (!location?.id) throw new ProviderError("Square has no active location that can take a card.", true);
  const profile = await squareCall<{ merchant?: { business_name?: string } }>(
    config,
    grant.token.access,
    "GET",
    `/v2/merchants/${encodeURIComponent(merchant)}`,
    null,
    fetcher,
  ).catch(() => null);
  return {
    externalAccountId: merchant,
    label: profile?.merchant?.business_name || location.business_name || "Square account",
    settings: { locationId: location.id },
    token: grant.token,
    tokenExpiresAt: grant.expiresAt,
  };
}

export async function squareRefresh(config: SquareConfig, token: SquareToken, fetcher: Fetcher = fetch): Promise<{ token: SquareToken; expiresAt: string | null }> {
  const grant = await squareGrant(config, { grant_type: "refresh_token", refresh_token: token.refresh }, fetcher);
  return { token: { access: grant.token.access, refresh: grant.token.refresh || token.refresh }, expiresAt: grant.expiresAt };
}

export async function squareDisconnect(config: SquareConfig, merchantId: string, fetcher: Fetcher = fetch): Promise<void> {
  const response = await fetcher(`${config.base}/oauth2/revoke`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Client ${config.appSecret}`, "Square-Version": SQUARE_VERSION },
    body: JSON.stringify({ client_id: config.appId, merchant_id: merchantId }),
  });
  if (!response.ok && response.status !== 404) throw new ProviderError("Square didn't let go of the account. Try again.", false);
}

export async function squareMint(
  config: SquareConfig,
  token: SquareToken,
  locationId: string,
  request: PayRequest,
  idempotencyKey: string,
  fetcher: Fetcher = fetch,
): Promise<Minted> {
  const body = await squareCall<{ payment_link?: { id?: string; url?: string } }>(
    config,
    token.access,
    "POST",
    "/v2/online-checkout/payment-links",
    {
      idempotency_key: idempotencyKey,
      quick_pay: { name: request.label, price_money: { amount: request.cents, currency: "USD" }, location_id: locationId },
      payment_note: `${PRODUCT_NAME} ${request.ref}`,
    },
    fetcher,
  );
  return checkedLink(body.payment_link?.url, body.payment_link?.id, ["square.link", "squareup.com", "squareupsandbox.com", "square.site"], "Square");
}

export function needsRefresh(expiresAt: string | null, now = Date.now()): boolean {
  if (!expiresAt) return false;
  return Date.parse(expiresAt) - now < 3 * 24 * 60 * 60 * 1000;
}

async function stripeCall<T>(
  config: StripeConfig,
  url: string,
  form: Record<string, string> | null,
  headers: Record<string, string> | null,
  fetcher: Fetcher,
): Promise<T> {
  const response = await fetcher(url, {
    method: form ? "POST" : "GET",
    headers: {
      authorization: `Basic ${Buffer.from(`${config.secretKey}:`).toString("base64")}`,
      ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      ...(headers ?? {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const body = (await response.json().catch(() => null)) as (T & { error?: unknown; error_description?: string }) | null;
  if (response.ok && body) return body;
  const code = body && typeof body.error === "object" && body.error ? (body.error as { code?: string }).code : body?.error;
  const attention =
    response.status === 401 || response.status === 403 || code === "account_invalid" || code === "invalid_grant" || code === "invalid_client";
  throw new ProviderError(attention ? "Stripe asked to connect again." : "Stripe didn't answer. Try again.", attention);
}

async function squareGrant(
  config: SquareConfig,
  grant: Record<string, string>,
  fetcher: Fetcher,
): Promise<{ token: SquareToken; merchantId: string; expiresAt: string | null }> {
  const response = await fetcher(`${config.base}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/json", "Square-Version": SQUARE_VERSION },
    body: JSON.stringify({ client_id: config.appId, client_secret: config.appSecret, ...grant }),
  });
  const body = (await response.json().catch(() => null)) as {
    access_token?: string;
    refresh_token?: string;
    merchant_id?: string;
    expires_at?: string;
  } | null;
  if (!response.ok || !body?.access_token || !body.merchant_id) {
    throw new ProviderError("Square asked to connect again.", response.status >= 400 && response.status < 500);
  }
  return {
    token: { access: body.access_token, refresh: body.refresh_token ?? "" },
    merchantId: body.merchant_id,
    expiresAt: body.expires_at ?? null,
  };
}

async function squareCall<T>(
  config: SquareConfig,
  access: string,
  method: "GET" | "POST",
  path: string,
  payload: unknown,
  fetcher: Fetcher,
): Promise<T> {
  const response = await fetcher(`${config.base}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${access}`,
      "Square-Version": SQUARE_VERSION,
      ...(payload ? { "content-type": "application/json" } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const body = (await response.json().catch(() => null)) as T | null;
  if (response.ok && body) return body;
  const attention = response.status === 401 || response.status === 403;
  throw new ProviderError(attention ? "Square asked to connect again." : "Square didn't answer. Try again.", attention);
}

function checkedLink(url: unknown, id: unknown, hosts: readonly string[], name: string): Minted {
  if (typeof url === "string") {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol === "https:" && hosts.some((item) => host === item || host.endsWith(`.${item}`))) {
        return { url: parsed.toString(), externalId: typeof id === "string" ? id : "" };
      }
    } catch {
      // Falls through to the error below.
    }
  }
  throw new ProviderError(`${name} sent back a link that didn't look right.`, false);
}
