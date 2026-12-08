// Accounts she signs into for money: Stripe and Square take payments, Plaid reads her bank.
// The phone only ever sees these safe fields. Tokens stay on the server.

export const PAY_ACCOUNTS = ["stripe", "square"] as const;
export const ACCOUNT_PROVIDERS = [...PAY_ACCOUNTS, "plaid"] as const;

export type PayProvider = (typeof PAY_ACCOUNTS)[number];
export type AccountProvider = (typeof ACCOUNT_PROVIDERS)[number];

export type AccountView = {
  provider: AccountProvider;
  state: "connected" | "error";
  label: string;
  detail: string;
  connectedAt: string | null;
};

export type PayStatus = {
  available: Record<AccountProvider, boolean>;
  accounts: AccountView[];
};

/** What the server needs to make one pay link. No client name, email, phone, or address. */
export type PayRequest = {
  provider: PayProvider;
  ref: string;
  cents: number;
  label: string;
};

export const NO_ACCOUNTS: PayStatus = {
  available: { stripe: false, square: false, plaid: false },
  accounts: [],
};

const MAX_CENTS = 5_000_000;

export function isPayProvider(value: unknown): value is PayProvider {
  return typeof value === "string" && (PAY_ACCOUNTS as readonly string[]).includes(value);
}

export function isAccountProvider(value: unknown): value is AccountProvider {
  return typeof value === "string" && (ACCOUNT_PROVIDERS as readonly string[]).includes(value);
}

export function cleanPayRequest(value: unknown): PayRequest | { error: string } {
  const body = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  if (!isPayProvider(body.provider)) return { error: "Pick Stripe or Square." };
  const ref = typeof body.ref === "string" ? body.ref.trim() : "";
  if (!/^[A-Za-z0-9:_-]{1,80}$/.test(ref)) return { error: "That job reference didn't read." };
  const cents = typeof body.cents === "number" ? Math.round(body.cents) : NaN;
  if (!Number.isFinite(cents) || cents < 100 || cents > MAX_CENTS) return { error: "A pay link needs an amount between $1 and $50,000." };
  const label = typeof body.label === "string" ? body.label.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  if (label === "") return { error: "A pay link needs a name for the work." };
  return { provider: body.provider, ref, cents, label };
}

export function connectedAccount(status: PayStatus, provider: AccountProvider): AccountView | null {
  return status.accounts.find((account) => account.provider === provider && account.state === "connected") ?? null;
}

export function cleanStatus(value: unknown): PayStatus {
  const body = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const available = body.available && typeof body.available === "object" ? (body.available as Record<string, unknown>) : {};
  const accounts = Array.isArray(body.accounts) ? body.accounts : [];
  return {
    available: {
      stripe: available.stripe === true,
      square: available.square === true,
      plaid: available.plaid === true,
    },
    accounts: accounts.flatMap((item): AccountView[] => {
      const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      if (!isAccountProvider(row.provider)) return [];
      return [
        {
          provider: row.provider,
          state: row.state === "connected" ? "connected" : "error",
          label: typeof row.label === "string" ? row.label.slice(0, 120) : "",
          detail: typeof row.detail === "string" ? row.detail.slice(0, 200) : "",
          connectedAt: typeof row.connectedAt === "string" ? row.connectedAt : null,
        },
      ];
    }),
  };
}
