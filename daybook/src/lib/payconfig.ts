// Server only. Each account stays off until its keys and DAYBOOK_TOKEN_KEY are set,
// the same way the cloud read stays off without DAYBOOK_AI_KEY.

import type { AccountProvider } from "./pay";
import { tokenKey } from "./secrets";

type Env = Record<string, string | undefined>;

export type StripeConfig = { secretKey: string; clientId: string };
export type SquareConfig = { appId: string; appSecret: string; base: string };
export type PlaidConfig = { clientId: string; secret: string; base: string };

export function stripeConfig(env: Env = process.env): StripeConfig | null {
  const secretKey = env.STRIPE_SECRET_KEY?.trim() ?? "";
  const clientId = env.STRIPE_CONNECT_CLIENT_ID?.trim() ?? "";
  if (!/^(sk|rk)_(test|live)_/.test(secretKey) || !/^ca_/.test(clientId) || !tokenKey(env.DAYBOOK_TOKEN_KEY)) return null;
  return { secretKey, clientId };
}

/** Signing secret for /api/pay/stripe/webhook. Without it, deposits from Stripe stay off. */
export function stripeWebhookSecret(env: Env = process.env): string | null {
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  return /^whsec_[A-Za-z0-9+/=_-]+$/.test(secret) ? secret : null;
}

export function squareConfig(env: Env = process.env): SquareConfig | null {
  const appId = env.SQUARE_APP_ID?.trim() ?? "";
  const appSecret = env.SQUARE_APP_SECRET?.trim() ?? "";
  if (appId === "" || appSecret === "" || !tokenKey(env.DAYBOOK_TOKEN_KEY)) return null;
  const sandbox = env.SQUARE_ENV?.trim() === "sandbox" || appId.startsWith("sandbox-");
  return { appId, appSecret, base: sandbox ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com" };
}

export function plaidConfig(env: Env = process.env): PlaidConfig | null {
  const clientId = env.PLAID_CLIENT_ID?.trim() ?? "";
  const secret = env.PLAID_SECRET?.trim() ?? "";
  if (clientId === "" || secret === "" || !tokenKey(env.DAYBOOK_TOKEN_KEY)) return null;
  const production = env.PLAID_ENV?.trim() === "production";
  return { clientId, secret, base: production ? "https://production.plaid.com" : "https://sandbox.plaid.com" };
}

export function available(env: Env = process.env): Record<AccountProvider, boolean> {
  return { stripe: Boolean(stripeConfig(env)), square: Boolean(squareConfig(env)), plaid: Boolean(plaidConfig(env)) };
}

/** Where a provider sends her back. DAYBOOK_PUBLIC_URL wins, because the provider matches it exactly. */
export function appOrigin(request: Request, env: Env = process.env): string {
  const configured = env.DAYBOOK_PUBLIC_URL?.trim() ?? "";
  if (configured !== "") {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the request's own origin.
    }
  }
  return new URL(request.url).origin;
}
