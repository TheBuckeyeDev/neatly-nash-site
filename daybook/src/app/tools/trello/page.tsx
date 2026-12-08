"use client";

import { useEffect, useState } from "react";

/** Trello returns the token in the hash, which the server never sees. This page hands it over once. */
export default function TrelloReturn() {
  const [message, setMessage] = useState("Connecting Trello…");
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") ?? "";
    const state = new URLSearchParams(window.location.search).get("state") ?? "";
    if (!token || !state) {
      window.location.replace("/?connect=trello&result=failed");
      return;
    }
    void fetch("/api/tools/trello/key", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ token, state }),
    })
      .then((response) => {
        window.location.replace(`/?connect=trello&result=${response.ok ? "ok" : "failed"}`);
      })
      .catch(() => setMessage("Trello didn't connect. Try again."));
  }, []);
  return <p className="lede">{message}</p>;
}
