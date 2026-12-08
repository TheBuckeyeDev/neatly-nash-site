import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, memberHasLogin, passwordProblem, sealPassword, usernameProblem } from "./auth.ts";

test("a username starts with a letter, and a password is at least 8 characters", () => {
  assert.equal(usernameProblem("ab"), "Use at least 3 letters or numbers.");
  assert.equal(usernameProblem("1krista"), "Start with a letter, then letters, numbers, dots, or dashes.");
  assert.equal(usernameProblem("Krista"), null);
  assert.equal(passwordProblem("short"), "Use 8 or more characters.");
  assert.equal(passwordProblem("tidy-nest-book"), null);
});

test("the stored password is a hash, not the password", async () => {
  const sealed = await sealPassword("tidy-nest-book");
  assert.equal(sealed.passwordHash.includes("tidy-nest-book"), false);
  assert.equal(sealed.passwordHash, await hashPassword("tidy-nest-book", sealed.passwordSalt));
  assert.notEqual(sealed.passwordHash, await hashPassword("other-book", sealed.passwordSalt));
  assert.equal(memberHasLogin({ username: "krista", ...sealed }), true);
  assert.equal(memberHasLogin({ username: "krista" }), false);
});
