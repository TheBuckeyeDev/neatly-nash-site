"use client";

import { useCallback, useEffect, useState } from "react";
import { serverSessionOn } from "../lib/session-flag";
import { cleanToolStatus, emptyToolStatus, toolsIn, type OrganizerTool, type ToolStatus } from "../lib/tools";

export function useToolStatus(enabled = true): { phase: "loading" | "ready" | "error"; status: ToolStatus; refresh: () => void; held: boolean } {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">(enabled ? "loading" : "ready");
  const [status, setStatus] = useState<ToolStatus>(emptyToolStatus());
  const [held, setHeld] = useState(false);
  const refresh = useCallback(() => {
    if (!enabled) {
      setHeld(false);
      setStatus(emptyToolStatus());
      setPhase("ready");
      return;
    }
    if (!serverSessionOn()) {
      setHeld(true);
      setStatus(emptyToolStatus());
      setPhase("ready");
      return;
    }
    setHeld(false);
    void fetch("/api/tools", { headers: { accept: "application/json" } })
      .then(async (response) => {
        if (response.status === 401) {
          setStatus(emptyToolStatus());
          setPhase("ready");
          return;
        }
        if (!response.ok) throw new Error("check");
        setStatus(cleanToolStatus(await response.json()));
        setPhase("ready");
      })
      .catch(() => setPhase("error"));
  }, [enabled]);
  useEffect(refresh, [refresh]);
  return { phase, status, refresh, held };
}

export function ToolList({
  section,
  phase,
  status,
  refresh,
  held = false,
}: {
  section: string;
  phase: "loading" | "ready" | "error";
  status: ToolStatus;
  refresh: () => void;
  held?: boolean;
}) {
  if (held) return null;
  return (
    <>
      {toolsIn(section).map((tool) => (
        <ToolRow key={tool.id} tool={tool} phase={phase} status={status} refresh={refresh} />
      ))}
    </>
  );
}

function ToolRow({
  tool,
  phase,
  status,
  refresh,
}: {
  tool: OrganizerTool;
  phase: "loading" | "ready" | "error";
  status: ToolStatus;
  refresh: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const account = status.accounts.find((item) => item.id === tool.id) ?? null;
  const live = phase === "ready" && status.available[tool.id];

  async function disconnect() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/tools/${tool.id}`, { method: "DELETE", headers: { accept: "application/json" } });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) setMessage(body?.error ?? "That didn't disconnect. Try again.");
      refresh();
    } catch {
      setMessage("That didn't disconnect. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveKey() {
    const trimmed = key.trim();
    if (!trimmed) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/tools/${tool.id}/key`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ key: trimmed }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string; label?: string } | null;
      if (!response.ok) {
        setMessage(body?.error ?? "That didn't connect. Try again.");
        return;
      }
      setKey("");
      refresh();
    } catch {
      setMessage("That didn't connect. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const showConnect = live && tool.auth === "oauth" && account?.state !== "connected";
  const showKey = live && tool.auth === "api_key" && account?.state !== "connected";
  const off = phase === "ready" && !live && !account;

  return (
    <div className="account-row">
      <p>
        {phase === "loading" ? `Checking ${tool.name}…` : null}
        {phase === "error" ? `Couldn't check ${tool.name}.` : null}
        {off ? (
          <>
            <strong>Off</strong> {tool.off.replace(/^Off\s+/i, "")}
          </>
        ) : null}
        {phase === "ready" && account?.state === "connected" ? (
          <>
            <strong>Connected</strong> · {account.label}
            {tool.connected ? `. ${tool.connected}` : "."}
          </>
        ) : null}
        {phase === "ready" && account && account.state !== "connected" ? (
          <>
            <strong>Needs attention</strong> · {account.detail || `${tool.name} asked to connect again.`}
          </>
        ) : null}
        {phase === "ready" && live && !account ? tool.ready : null}
      </p>
      {showConnect ? (
        <div className="row-actions">
          <a className="secondary" href={`/api/tools/${tool.id}/connect`}>
            {account ? `Reconnect ${tool.name}` : `Connect ${tool.name}`}
          </a>
        </div>
      ) : null}
      {showKey ? (
        <label>
          {tool.name} API key
          <input
            type="password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void saveKey();
              }
            }}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button className="secondary" type="button" disabled={busy || key.trim() === ""} onClick={() => void saveKey()}>
            {busy ? "Checking…" : `Connect ${tool.name}`}
          </button>
        </label>
      ) : null}
      {account ? (
        <div className="row-actions">
          <button className="text-btn" type="button" disabled={busy} onClick={() => void disconnect()}>
            Disconnect
          </button>
        </div>
      ) : null}
      {message ? <p className="note-line">{message}</p> : null}
    </div>
  );
}
