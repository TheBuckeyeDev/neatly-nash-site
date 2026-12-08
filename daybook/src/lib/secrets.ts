// Server only. Tokens from Square and Plaid are sealed with DAYBOOK_TOKEN_KEY before they
// reach the database, and the OAuth state is signed with a key derived from it. With no
// key set, nothing that needs a token can connect.

import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type OAuthState = { owner: string; provider: string; nonce: string; exp: number };

const STATE_TTL_SECONDS = 600;

export function tokenKey(raw = process.env.DAYBOOK_TOKEN_KEY): Buffer | null {
  const value = raw?.trim() ?? "";
  if (value === "") return null;
  const key = /^[0-9a-f]{64}$/i.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  return key.length === 32 ? key : null;
}

export function seal(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function unseal(sealed: string, key: Buffer): string | null {
  const [version, iv, tag, body] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || body === undefined) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function newNonce(): string {
  return randomBytes(18).toString("base64url");
}

export function signState(owner: string, provider: string, nonce: string, key: Buffer, now = Date.now()): string {
  const payload: OAuthState = { owner, provider, nonce, exp: Math.floor(now / 1000) + STATE_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${stateMac(body, key)}`;
}

export function readState(state: string, key: Buffer, now = Date.now()): OAuthState | null {
  const [body, mac] = state.split(".");
  if (!body || !mac) return null;
  const expected = Buffer.from(stateMac(body, key));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OAuthState;
    if (typeof payload.owner !== "string" || typeof payload.provider !== "string" || typeof payload.nonce !== "string") return null;
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(now / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function stateMac(body: string, key: Buffer): string {
  const signing = createHmac("sha256", key).update("sortlight oauth state").digest();
  return createHmac("sha256", signing).update(body).digest("base64url");
}
