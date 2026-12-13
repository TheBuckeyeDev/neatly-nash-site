"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { NO_ACCOUNTS, cleanStatus, connectedAccount, type PayProvider, type PayRequest, type PayStatus } from "../lib/pay";
import { serverSessionOn } from "../lib/session-flag";

/** href is the pasted link or handle link; mint asks the server for a link on her connected account. */
export type PayAsk = { href: string | null; note: string | null; mint?: PayRequest | null };

type Accounts = { status: PayStatus; refresh: () => void };

const AccountsContext = createContext<Accounts>({ status: NO_ACCOUNTS, refresh: () => {} });

export function PayAccountsProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<PayStatus>(NO_ACCOUNTS);
  const refresh = useCallback(() => {
    if (!serverSessionOn()) {
      setStatus(NO_ACCOUNTS);
      return;
    }
    void fetch("/api/pay", { headers: { accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        minted.clear();
        setStatus(body ? cleanStatus(body) : NO_ACCOUNTS);
      })
      .catch(() => setStatus(NO_ACCOUNTS));
  }, []);
  return <AccountsContext.Provider value={{ status, refresh }}>{children}</AccountsContext.Provider>;
}

export function usePayAccounts(): Accounts {
  return useContext(AccountsContext);
}

const minted = new Map<string, Promise<string | null>>();

/** The link to send: a fresh one from Stripe or Square when she connected it, else the pasted one. */
export function usePayHref(ask: PayAsk): { href: string | null; making: boolean } {
  const { status, refresh } = usePayAccounts();
  const request = ask.mint && connectedAccount(status, ask.mint.provider) ? ask.mint : null;
  const key = request ? `${request.provider}|${request.ref}|${request.cents}|${request.label}` : "";
  const [made, setMade] = useState<{ key: string; href: string | null } | null>(null);
  useEffect(() => {
    if (!request) return;
    let live = true;
    let pending = minted.get(key);
    if (!pending) {
      pending = fetch("/api/pay/link", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(request),
      })
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as { url?: string; attention?: boolean } | null;
          if (response.ok && typeof body?.url === "string") return body.url;
          minted.delete(key);
          if (body?.attention) refresh();
          return null;
        })
        .catch(() => {
          minted.delete(key);
          return null;
        });
      minted.set(key, pending);
    }
    void pending.then((href) => {
      if (live) setMade({ key, href });
    });
    return () => {
      live = false;
    };
  }, [key]);
  if (!request) return { href: ask.href, making: false };
  if (made?.key !== key) return { href: null, making: true };
  return { href: made.href ?? ask.href, making: false };
}

/** Opens the pay link, or copies the words a client needs when the tool has no link (Chime). */
export function PayButton({ ask, className, children }: { ask: PayAsk; className: string; children: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const { href, making } = usePayHref(ask);
  if (making) {
    return (
      <button className={className} type="button" disabled>
        Making the pay link…
      </button>
    );
  }
  if (href) {
    return (
      <a className={className} href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  if (!ask.note) return null;
  const note = ask.note;
  return (
    <button
      className={className}
      type="button"
      onClick={() => {
        void navigator.clipboard
          .writeText(note)
          .then(() => setCopied(true))
          .catch(() => setCopied(false));
      }}
    >
      {copied ? "Copied. Paste it in a text." : "Copy how to pay"}
    </button>
  );
}

/** Connect, Connected, or Needs attention for one account. Hidden when the server has no keys for it. */
export function PayAccountRow({ provider, name }: { provider: PayProvider; name: string }) {
  const { status, refresh } = usePayAccounts();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!status.available[provider]) return null;
  const account = status.accounts.find((item) => item.provider === provider) ?? null;

  async function disconnect() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/pay/${provider}`, { method: "DELETE", headers: { accept: "application/json" } });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) setMessage(body?.error ?? "That didn't disconnect. Try again.");
      refresh();
    } catch {
      setMessage("That didn't disconnect. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-row">
      {account?.state === "connected" ? (
        <p>
          <strong>Connected</strong> · {account.label}. Each job gets its own {name} link for the exact amount.
        </p>
      ) : account ? (
        <p>
          <strong>Needs attention</strong> · {account.detail || `${name} asked to connect again.`} The pasted link below still works.
        </p>
      ) : (
        <p>Sign in to {name} and each job gets its own link for the exact amount. Or paste one link below.</p>
      )}
      <div className="row-actions">
        {account?.state === "connected" ? null : (
          <a className="secondary" href={`/api/pay/${provider}/connect`}>
            {account ? "Reconnect" : `Connect ${name}`}
          </a>
        )}
        {account ? (
          <button className="text-btn" type="button" disabled={busy} onClick={() => void disconnect()}>
            Disconnect
          </button>
        ) : null}
      </div>
      {message ? <p className="note-line">{message}</p> : null}
    </div>
  );
}

export function canAsk(ask: PayAsk, status: PayStatus): boolean {
  return Boolean(ask.href || ask.note || (ask.mint && connectedAccount(status, ask.mint.provider)));
}
