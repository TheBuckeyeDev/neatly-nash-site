import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("no shared demo password ships, and the sign-in screen shows Look around only", () => {
  const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const signIn = screen.slice(screen.indexOf("function SignIn("), screen.indexOf("function ForgotPassword("));
  assert.doesNotMatch(auth, /DEMO_ORGANIZER/);
  assert.doesNotMatch(auth, /neatly-os/);
  assert.match(signIn, /Look around/);
  assert.match(signIn, /Forgot password/);
  assert.match(signIn, /Log in/);
  assert.match(signIn, /Create account/);
  assert.match(signIn, /VALUE_LINE/);
  assert.match(signIn, /<SiteLink \/>/);
  assert.match(signIn, /initialUsername/);
  assert.doesNotMatch(signIn, /Demo organizer/);
  assert.doesNotMatch(signIn, /neatly-os/);
  assert.doesNotMatch(signIn, /Opening the book/);
  assert.doesNotMatch(screen, /DEMO_ORGANIZER/);
  assert.doesNotMatch(screen, /Fill and sign in/);
  assert.doesNotMatch(screen, /Opening the book/);
  assert.match(screen, /Opening Neatly OS/);
  assert.match(screen, /This is taking a while/);
  assert.match(screen, /Try again/);
  assert.match(screen, /https:\/\/neatlyos\.com/);
  const firstRun = screen.slice(screen.indexOf("function FirstRun("), screen.indexOf("function SignIn("));
  assert.doesNotMatch(firstRun, /\bbook\b/i);
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const gateFields = css.slice(css.indexOf(".gate-screen input {"), css.indexOf(".gate-note"));
  assert.match(gateFields, /background:\s*var\(--paper\)/);
  assert.doesNotMatch(gateFields, /#fff/);
});
