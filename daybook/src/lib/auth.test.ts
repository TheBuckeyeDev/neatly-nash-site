import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEMO_ORGANIZER, hashPassword, memberHasLogin, passwordProblem, sealPassword, usernameProblem } from "./auth.ts";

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

test("the sign-in screen writes the demo organizer and fills those fields", async () => {
  assert.equal(usernameProblem(DEMO_ORGANIZER.username), null);
  assert.equal(passwordProblem(DEMO_ORGANIZER.password), null);
  assert.equal(await hashPassword(DEMO_ORGANIZER.password, DEMO_ORGANIZER.passwordSalt), DEMO_ORGANIZER.passwordHash);
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const signIn = screen.slice(screen.indexOf("function SignIn("), screen.indexOf("async function framesOf("));
  assert.match(signIn, /Demo organizer/);
  assert.match(signIn, /Username <strong>\{demo\.username\}<\/strong>/);
  assert.match(signIn, /Password <strong>\{demo\.password\}<\/strong>/);
  assert.match(signIn, /setUsername\(demo\.username\)/);
  assert.match(signIn, /setPassword\(demo\.password\)/);
  assert.match(signIn, /onSubmit\(demo\.username, demo\.password\)/);
  assert.match(signIn, /Fill and sign in/);
  assert.match(signIn, /autoComplete="username"/);
  assert.match(signIn, /type="password"/);
  assert.match(signIn, /Start my own/);
  assert.match(screen, /username: DEMO_ORGANIZER\.username/);
  assert.match(screen, /password: DEMO_ORGANIZER\.password/);
});
