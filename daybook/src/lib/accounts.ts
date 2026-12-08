// Server only. One row per organizer per account. The sealed token never leaves this file
// except through openToken, and accountViews returns only what the phone may show.

import { sql } from "./db";
import { isAccountProvider, type AccountView, type PayProvider } from "./pay";
import { seal, tokenKey, unseal } from "./secrets";

export type AccountRecord = {
  owner: string;
  provider: string;
  state: "connected" | "error";
  label: string;
  externalAccountId: string;
  settings: Record<string, string>;
  tokenCipher: string;
  tokenExpiresAt: string | null;
  detail: string;
  connectedAt: string | null;
};

type AccountRow = {
  owner: string;
  provider: string;
  state: string;
  account_label: string;
  external_account_id: string;
  settings: string;
  token_cipher: string;
  token_expires_at: string | Date | null;
  status_detail: string;
  connected_at: string | Date | null;
};

export async function readAccount(owner: string, provider: string): Promise<AccountRecord | null> {
  const rows = await sql<AccountRow>("select * from connected_accounts where owner = $1 and provider = $2", [owner, provider]);
  return rows[0] ? fromRow(rows[0]) : null;
}

export type StoredAccount = {
  provider: string;
  state: "connected" | "error";
  label: string;
  detail: string;
  connectedAt: string | null;
};

export async function listAccounts(owner: string): Promise<StoredAccount[]> {
  const rows = await sql<AccountRow>("select * from connected_accounts where owner = $1 order by provider", [owner]);
  return rows.map(fromRow).map((record) => ({
    provider: record.provider,
    state: record.state,
    label: record.label,
    detail: record.detail,
    connectedAt: record.connectedAt,
  }));
}

export async function accountViews(owner: string): Promise<AccountView[]> {
  const rows = await listAccounts(owner);
  return rows.flatMap((record) => (isAccountProvider(record.provider) ? [{ ...record, provider: record.provider }] : []));
}

export async function saveAccount(record: AccountRecord): Promise<void> {
  await sql(
    `insert into connected_accounts (
      owner, provider, state, account_label, external_account_id, settings, token_cipher, token_expires_at, status_detail, connected_at
    ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    on conflict (owner, provider) do update set
      state = excluded.state,
      account_label = excluded.account_label,
      external_account_id = excluded.external_account_id,
      settings = excluded.settings,
      token_cipher = excluded.token_cipher,
      token_expires_at = excluded.token_expires_at,
      status_detail = excluded.status_detail,
      connected_at = excluded.connected_at`,
    [
      record.owner,
      record.provider,
      record.state,
      record.label.slice(0, 120),
      record.externalAccountId,
      JSON.stringify(record.settings),
      record.tokenCipher,
      record.tokenExpiresAt,
      record.detail.slice(0, 200),
      record.connectedAt,
    ],
  );
}

export async function markAttention(owner: string, provider: string, detail: string): Promise<void> {
  await sql("update connected_accounts set state = 'error', status_detail = $3 where owner = $1 and provider = $2", [
    owner,
    provider,
    detail.slice(0, 200),
  ]);
}

export async function markSynced(owner: string, provider: string): Promise<void> {
  await sql("update connected_accounts set last_sync_at = now() where owner = $1 and provider = $2", [owner, provider]);
}

export async function forgetAccount(owner: string, provider: string): Promise<void> {
  await sql("delete from connected_accounts where owner = $1 and provider = $2", [owner, provider]);
  await sql("delete from pay_links where owner = $1 and provider = $2", [owner, provider]);
}

export function sealToken(token: unknown): string {
  const key = tokenKey();
  if (!key) throw new Error("DAYBOOK_TOKEN_KEY is not set.");
  return seal(JSON.stringify(token), key);
}

export function openToken<T>(record: AccountRecord): T | null {
  const key = tokenKey();
  if (!key || record.tokenCipher === "") return null;
  const plain = unseal(record.tokenCipher, key);
  if (plain === null) return null;
  try {
    return JSON.parse(plain) as T;
  } catch {
    return null;
  }
}

export async function cachedLink(owner: string, provider: PayProvider, ref: string, cents: number): Promise<string | null> {
  const rows = await sql<{ url: string }>(
    "select url from pay_links where owner = $1 and provider = $2 and ref = $3 and cents = $4",
    [owner, provider, ref, cents],
  );
  return rows[0]?.url ?? null;
}

export async function saveLink(owner: string, provider: PayProvider, ref: string, cents: number, url: string, externalId: string): Promise<void> {
  await sql(
    `insert into pay_links (owner, provider, ref, cents, url, external_id) values ($1, $2, $3, $4, $5, $6)
    on conflict (owner, provider, ref, cents) do update set url = excluded.url, external_id = excluded.external_id`,
    [owner, provider, ref, cents, url, externalId],
  );
}

function fromRow(row: AccountRow): AccountRecord {
  let settings: Record<string, string> = {};
  try {
    const parsed = JSON.parse(row.settings) as unknown;
    if (parsed && typeof parsed === "object") settings = parsed as Record<string, string>;
  } catch {
    settings = {};
  }
  return {
    owner: row.owner,
    provider: row.provider,
    state: row.state === "connected" ? "connected" : "error",
    label: row.account_label,
    externalAccountId: row.external_account_id,
    settings,
    tokenCipher: row.token_cipher,
    tokenExpiresAt: isoOrNull(row.token_expires_at),
    detail: row.status_detail,
    connectedAt: isoOrNull(row.connected_at),
  };
}

function isoOrNull(value: string | Date | null): string | null {
  if (value === null) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
