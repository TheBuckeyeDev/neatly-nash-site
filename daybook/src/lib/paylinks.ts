// Server only. Connect, disconnect, and mint for the pay accounts. A failed refresh or a
// 401 sets Needs attention, and the phone falls back to the pasted link.

import { createHash } from "node:crypto";
import {
  cachedLink,
  forgetAccount,
  markAttention,
  markSynced,
  openToken,
  readAccount,
  saveAccount,
  saveLink,
  sealToken,
} from "./accounts";
import {
  PROVIDER_NAMES,
  ProviderError,
  needsRefresh,
  squareAuthorizeUrl,
  squareDisconnect,
  squareFinish,
  squareMint,
  squareRefresh,
  stripeAuthorizeUrl,
  stripeDisconnect,
  stripeFinish,
  stripeMint,
  type Finished,
  type SquareToken,
} from "./connectors";
import type { PayProvider, PayRequest } from "./pay";
import { squareConfig, stripeConfig } from "./payconfig";

export function callbackPath(provider: PayProvider): string {
  return `/api/pay/${provider}/callback`;
}

export function authorizeUrl(provider: PayProvider, state: string, origin: string): string | null {
  const redirect = `${origin}${callbackPath(provider)}`;
  if (provider === "stripe") {
    const config = stripeConfig();
    return config ? stripeAuthorizeUrl(config, state, redirect) : null;
  }
  const config = squareConfig();
  return config ? squareAuthorizeUrl(config, state, redirect) : null;
}

export async function finishConnect(provider: PayProvider, owner: string, code: string, origin: string): Promise<string> {
  let finished: Finished;
  if (provider === "stripe") {
    const config = stripeConfig();
    if (!config) throw new ProviderError("Stripe isn't set up on this server.", false);
    finished = await stripeFinish(config, code);
  } else {
    const config = squareConfig();
    if (!config) throw new ProviderError("Square isn't set up on this server.", false);
    finished = await squareFinish(config, code, `${origin}${callbackPath(provider)}`);
  }
  await forgetAccount(owner, provider);
  await saveAccount({
    owner,
    provider,
    state: "connected",
    label: finished.label,
    externalAccountId: finished.externalAccountId,
    settings: finished.settings,
    tokenCipher: finished.token ? sealToken(finished.token) : "",
    tokenExpiresAt: finished.tokenExpiresAt,
    detail: "",
    connectedAt: new Date().toISOString(),
  });
  return finished.label;
}

export async function disconnect(provider: PayProvider, owner: string): Promise<void> {
  const record = await readAccount(owner, provider);
  if (!record) return;
  try {
    if (provider === "stripe") {
      const config = stripeConfig();
      if (config) await stripeDisconnect(config, record.externalAccountId);
    } else {
      const config = squareConfig();
      if (config) await squareDisconnect(config, record.externalAccountId);
    }
  } catch (error) {
    // A grant the provider already dropped still has to leave this server.
    if (!(error instanceof ProviderError) || !error.attention) throw error;
  }
  await forgetAccount(owner, provider);
}

export async function mintLink(owner: string, request: PayRequest): Promise<string> {
  const cached = await cachedLink(owner, request.provider, request.ref, request.cents);
  if (cached) return cached;
  const record = await readAccount(owner, request.provider);
  const name = PROVIDER_NAMES[request.provider];
  if (!record || record.state !== "connected") throw new ProviderError(`${name} isn't connected.`, true);
  const idempotencyKey = createHash("sha256").update(`${owner}|${request.provider}|${request.ref}|${request.cents}`).digest("hex").slice(0, 48);
  try {
    let minted;
    if (request.provider === "stripe") {
      const config = stripeConfig();
      if (!config) throw new ProviderError("Stripe isn't set up on this server.", false);
      minted = await stripeMint(config, record.externalAccountId, request, idempotencyKey, fetch, owner);
    } else {
      const config = squareConfig();
      if (!config) throw new ProviderError("Square isn't set up on this server.", false);
      let token = openToken<SquareToken>(record);
      if (!token) throw new ProviderError("Square asked to connect again.", true);
      if (needsRefresh(record.tokenExpiresAt)) {
        const fresh = await squareRefresh(config, token);
        token = fresh.token;
        await saveAccount({ ...record, tokenCipher: sealToken(token), tokenExpiresAt: fresh.expiresAt });
      }
      minted = await squareMint(config, token, record.settings.locationId ?? "", request, idempotencyKey);
    }
    await saveLink(owner, request.provider, request.ref, request.cents, minted.url, minted.externalId);
    await markSynced(owner, request.provider);
    return minted.url;
  } catch (error) {
    if (error instanceof ProviderError && error.attention) await markAttention(owner, request.provider, error.message);
    throw error;
  }
}
