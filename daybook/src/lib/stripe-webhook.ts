// Server only. Stripe signs each webhook; we check that signature before any deposit is recorded.

import { createHmac, timingSafeEqual } from "node:crypto";

export const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

export type StripeWebhookEvent = {
  type?: string;
  data?: { object?: { metadata?: Record<string, string>; client_reference_id?: string } };
};

/** Builds the Stripe-Signature header for tests. */
export function stripeTestSignature(payload: string, secret: string, at = Math.floor(Date.now() / 1000)): string {
  const digest = signPayload(payload, secret, at);
  return `t=${at},v1=${digest}`;
}

/**
 * Checks Stripe-Signature against the raw body and endpoint secret.
 * Returns the parsed event, or null when the call is forged, stale, or misconfigured.
 */
export function verifyStripeWebhook(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): StripeWebhookEvent | null {
  if (!secret || !signatureHeader || rawBody === "") return null;
  const parts = parseSignature(signatureHeader);
  if (!parts) return null;
  if (Math.abs(nowSeconds - parts.t) > STRIPE_SIGNATURE_TOLERANCE_SECONDS) return null;
  const expected = Buffer.from(signPayload(rawBody, secret, parts.t), "hex");
  const matched = parts.v1.some((given) => {
    try {
      const actual = Buffer.from(given, "hex");
      return actual.length === expected.length && timingSafeEqual(actual, expected);
    } catch {
      return false;
    }
  });
  if (!matched) return null;
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as StripeWebhookEvent;
  } catch {
    return null;
  }
}

function parseSignature(header: string): { t: number; v1: string[] } | null {
  let t = 0;
  const v1: string[] = [];
  for (const piece of header.split(",")) {
    const [key, value] = piece.split("=", 2);
    if (!key || value === undefined) continue;
    if (key.trim() === "t") {
      const stamp = Number(value.trim());
      if (!Number.isFinite(stamp) || stamp <= 0) return null;
      t = stamp;
    } else if (key.trim() === "v1" && /^[a-f0-9]+$/i.test(value.trim())) {
      v1.push(value.trim().toLowerCase());
    }
  }
  return t > 0 && v1.length > 0 ? { t, v1 } : null;
}

function signPayload(payload: string, secret: string, timestamp: number): string {
  return createHmac("sha256", webhookKey(secret)).update(`${timestamp}.${payload}`, "utf8").digest("hex");
}

function webhookKey(secret: string): Buffer {
  if (secret.startsWith("whsec_")) return Buffer.from(secret.slice("whsec_".length), "base64");
  return Buffer.from(secret, "utf8");
}
