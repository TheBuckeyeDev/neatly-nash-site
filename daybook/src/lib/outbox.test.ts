import assert from "node:assert/strict";
import test from "node:test";
import { createOutbox } from "./outbox.ts";

test("a send waits while offline and goes when the signal is back", async () => {
  const sent: string[] = [];
  const box = createOutbox(async (_url, body) => {
    sent.push(body);
    return { ok: true };
  });
  const waiting = box.send("/api/read", "{\"note\":\"pantry\"}", false);
  assert.equal(box.pending(), 1);
  assert.deepEqual(sent, []);
  const flushed = box.flush();
  assert.deepEqual(await waiting, { ok: true });
  assert.equal(await flushed, 1);
  assert.equal(box.pending(), 0);
  assert.deepEqual(sent, ["{\"note\":\"pantry\"}"]);
});
