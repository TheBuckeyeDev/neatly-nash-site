import assert from "node:assert/strict";
import test from "node:test";
import { latestThreads, threadFor } from "./thread.ts";

const messages = [
  { id: "1", clientId: "sam", name: "Sam Reyes", kind: "text" as const, who: "them" as const, body: "Can you come to Brentwood?", at: "2026-12-06T15:00:00.000Z" },
  { id: "2", clientId: "sam", name: "Sam Reyes", kind: "text" as const, who: "her" as const, body: "Thursday works.", at: "2026-12-06T16:00:00.000Z" },
  { id: "3", clientId: "drew", name: "Drew Patel", kind: "call" as const, who: "them" as const, body: "Called about the garage.", at: "2026-12-06T18:00:00.000Z" },
];

test("a thread stays in order, and home shows the newest line", () => {
  const thread = threadFor(messages, "sam");
  assert.equal(thread.map((message) => message.body).join(" "), "Can you come to Brentwood? Thursday works.");
  const latest = latestThreads(messages);
  assert.equal(latest[0]?.body, "Called about the garage.");
  assert.equal(latest.find((message) => message.clientId === "sam")?.body, "Thursday works.");
});
