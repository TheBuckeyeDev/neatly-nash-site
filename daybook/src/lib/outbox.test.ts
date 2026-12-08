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

test("a waiting photo read is still there after the phone is opened again", async () => {
  const saved = new Map<string, string>();
  const memory = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
  const first = createOutbox(async () => ({ ok: false }), memory);
  void first.send("/api/read", "{\"note\":\"pantry\",\"photos\":[\"data:image/jpeg;base64,aaa\"]}", false);
  assert.equal(first.pending(), 1);
  const sent: string[] = [];
  const reopened = createOutbox(async (_url, body) => {
    sent.push(body);
    return { fill: { condition: "typical" } };
  }, memory);
  assert.equal(reopened.pending(), 1);
  assert.equal(await reopened.flush(), 1);
  assert.equal(reopened.pending(), 0);
  assert.match(sent[0] ?? "", /pantry/);
  assert.match(sent[0] ?? "", /aaa/);
});
