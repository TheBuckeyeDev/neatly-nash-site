import assert from "node:assert/strict";
import test from "node:test";
import { recordSignInTry, signInLimited } from "./signin-limit.ts";

function memory() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

test("sign-in slows down after too many misses", () => {
  const mem = memory();
  assert.equal(signInLimited(mem), false);
  for (let i = 0; i < 11; i += 1) recordSignInTry(false, mem);
  assert.equal(signInLimited(mem), false);
  recordSignInTry(false, mem);
  assert.equal(signInLimited(mem), true);
  recordSignInTry(true, mem);
  assert.equal(signInLimited(mem), false);
});