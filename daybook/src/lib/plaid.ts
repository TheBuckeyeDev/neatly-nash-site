// Server only. Plaid Link: the server makes a link_token, the phone opens Link, and the
// server trades the public_token for an access_token that is sealed and never sent back.
// Only the transactions product is asked for, over 60 days, and only money in is kept.

import { createHash } from "node:crypto";
import { bankDeposits, type BankDeposit, type PlaidTransaction } from "./bank";
import { ProviderError, type Fetcher } from "./connectors";
import type { PlaidConfig } from "./payconfig";
import { PRODUCT_NAME } from "./product";

const DAYS_REQUESTED = 60;
const MAX_PAGES = 8;
const ATTENTION = new Set(["ITEM_LOGIN_REQUIRED", "INVALID_ACCESS_TOKEN", "ITEM_NOT_FOUND", "ACCESS_NOT_GRANTED", "PENDING_EXPIRATION"]);

export async function plaidLinkToken(config: PlaidConfig, owner: string, fetcher: Fetcher = fetch): Promise<string> {
  const body = await plaidCall<{ link_token?: string }>(
    config,
    "/link/token/create",
    {
      client_name: PRODUCT_NAME,
      language: "en",
      country_codes: ["US"],
      user: { client_user_id: plaidUserId(owner) },
      products: ["transactions"],
      transactions: { days_requested: DAYS_REQUESTED },
    },
    fetcher,
  );
  if (typeof body.link_token !== "string") throw new ProviderError("Plaid didn't start. Try again.", false);
  return body.link_token;
}

export async function plaidExchange(config: PlaidConfig, publicToken: string, fetcher: Fetcher = fetch): Promise<{ access: string; itemId: string }> {
  const body = await plaidCall<{ access_token?: string; item_id?: string }>(config, "/item/public_token/exchange", { public_token: publicToken }, fetcher);
  if (typeof body.access_token !== "string" || typeof body.item_id !== "string") throw new ProviderError("Plaid didn't finish. Try again.", false);
  return { access: body.access_token, itemId: body.item_id };
}

export async function plaidDeposits(
  config: PlaidConfig,
  access: string,
  today: string,
  fetcher: Fetcher = fetch,
): Promise<{ ready: boolean; deposits: BankDeposit[] }> {
  const seen: PlaidTransaction[] = [];
  let cursor = "";
  let ready = true;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const body = await plaidCall<{
      added?: PlaidTransaction[];
      modified?: PlaidTransaction[];
      next_cursor?: string;
      has_more?: boolean;
      transactions_update_status?: string;
    }>(config, "/transactions/sync", { access_token: access, cursor: cursor || undefined, count: 500 }, fetcher);
    seen.push(...(body.added ?? []), ...(body.modified ?? []));
    if (body.transactions_update_status === "NOT_READY") ready = false;
    if (!body.has_more || typeof body.next_cursor !== "string") break;
    cursor = body.next_cursor;
  }
  return { ready: ready || seen.length > 0, deposits: bankDeposits(seen, today) };
}

export async function plaidRemove(config: PlaidConfig, access: string, fetcher: Fetcher = fetch): Promise<void> {
  await plaidCall(config, "/item/remove", { access_token: access }, fetcher);
}

/** Plaid needs a stable id per person. It gets a hash, not her account id or email. */
export function plaidUserId(owner: string): string {
  return createHash("sha256").update(`sortlight|${owner}`).digest("hex").slice(0, 40);
}

async function plaidCall<T>(config: PlaidConfig, path: string, payload: Record<string, unknown>, fetcher: Fetcher): Promise<T> {
  const response = await fetcher(`${config.base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: config.clientId, secret: config.secret, ...payload }),
  });
  const body = (await response.json().catch(() => null)) as (T & { error_code?: string }) | null;
  if (response.ok && body) return body;
  const code = body?.error_code ?? "";
  if (ATTENTION.has(code)) throw new ProviderError("Your bank asked to sign in again.", true);
  if (code === "PRODUCT_NOT_READY") throw new ProviderError("Your bank is still loading. Check again in a minute.", false);
  throw new ProviderError("Plaid didn't answer. Try again.", false);
}
