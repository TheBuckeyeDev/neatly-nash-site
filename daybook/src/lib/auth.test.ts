import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEMO_ORGANIZER,
  hashPassword,
  isDemoLogin,
  memberHasLogin,
  nameFromUsername,
  passwordProblem,
  sealPassword,
  usernameProblem,
} from "./auth.ts";

test("a username starts with a letter, an email is allowed, and a password is at least 8 characters", () => {
  assert.equal(usernameProblem("ab"), "Use at least 3 letters or numbers.");
  assert.equal(usernameProblem("1krista"), "Start with a letter, then letters, numbers, dots, or dashes. An email also works.");
  assert.equal(usernameProblem("Krista"), null);
  assert.equal(usernameProblem("sarah@example.com"), null);
  assert.equal(usernameProblem("Sarah@Example.COM"), null);
  assert.equal(usernameProblem("1krista@example.com"), null);
  assert.equal(usernameProblem("not-an-email@"), "Use a real email, or a username with letters, numbers, dots, or dashes.");
  assert.equal(usernameProblem("a@b.c"), null);
  assert.equal(passwordProblem("short"), "Use 8 or more characters.");
  assert.equal(passwordProblem("tidy-nest-book"), null);
  assert.equal(nameFromUsername("krista"), "Krista");
  assert.equal(nameFromUsername("sarah@example.com"), "Sarah");
});

test("the stored password is a hash, not the password", async () => {
  const sealed = await sealPassword("tidy-nest-book");
  assert.equal(sealed.passwordHash.includes("tidy-nest-book"), false);
  assert.equal(sealed.passwordHash, await hashPassword("tidy-nest-book", sealed.passwordSalt));
  assert.notEqual(sealed.passwordHash, await hashPassword("other-book", sealed.passwordSalt));
  assert.equal(memberHasLogin({ username: "krista", ...sealed }), true);
  assert.equal(memberHasLogin({ username: "krista" }), false);
});

test("the public demo login is hashed, and the sign-in screen offers it beside Look around", async () => {
  assert.equal(DEMO_ORGANIZER.username, "organizer");
  assert.equal(DEMO_ORGANIZER.password, "neatly-os");
  assert.equal(DEMO_ORGANIZER.passwordHash, await hashPassword(DEMO_ORGANIZER.password, DEMO_ORGANIZER.passwordSalt));
  assert.equal(DEMO_ORGANIZER.passwordHash.includes(DEMO_ORGANIZER.password), false);
  assert.equal(isDemoLogin("Organizer", "neatly-os"), true);
  assert.equal(isDemoLogin("organizer", "wrong-pass"), false);
  const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const signIn = screen.slice(screen.indexOf("function SignIn("), screen.indexOf("function ForgotPassword("));
  assert.match(auth, /DEMO_ORGANIZER/);
  assert.match(signIn, /Look around/);
  assert.match(signIn, /Try the demo/);
  assert.match(signIn, /Forgot password/);
  assert.match(signIn, /Log in/);
  assert.match(signIn, /Create account/);
  assert.match(signIn, /ValueHeadline/);
  assert.match(signIn, /<GateShell/);
  assert.match(signIn, /hero/);
  assert.match(screen, /VALUE_HEADLINES/);
  assert.match(screen, /VALUE_SUBHEAD/);
  assert.match(screen, /gate-subhead/);
  assert.doesNotMatch(screen, /runs the book/i);
  assert.doesNotMatch(screen, /reads the room/i);
  assert.match(signIn, /<SiteLink \/>/);
  assert.match(signIn, /initialUsername/);
  assert.match(signIn, /Demo organizer/);
  assert.match(signIn, /Fill and sign in/);
  assert.match(signIn, /PasswordField/);
  assert.doesNotMatch(signIn, /Opening the book/);
  assert.match(screen, /DEMO_ORGANIZER/);
  assert.match(screen, /Show password/);
  assert.match(screen, /Hide password/);
  assert.doesNotMatch(screen, /Opening the book/);
  assert.match(screen, /Opening Neatly OS/);
  assert.match(screen, /This is taking a while/);
  assert.match(screen, /Try again/);
  assert.match(screen, /https:\/\/neatlyos\.com/);
  const firstRun = screen.slice(screen.indexOf("function FirstRun("), screen.indexOf("function SignIn("));
  assert.doesNotMatch(firstRun, /\bbook\b/i);
  assert.doesNotMatch(firstRun, /Your business name/);
  assert.doesNotMatch(firstRun, /Your day rate/);
  assert.match(firstRun, /Username or email/);
  assert.match(firstRun, /PasswordField/);
  const forgot = screen.slice(screen.indexOf("function ForgotPassword("), screen.indexOf("function Opening("));
  assert.match(forgot, /PasswordField/);
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const gateFields = css.slice(css.indexOf(".gate-screen input {"), css.indexOf(".gate-note"));
  assert.match(gateFields, /background:\s*var\(--cream\)/);
  assert.doesNotMatch(gateFields, /#fff/);
  assert.match(css, /\.password-toggle/);
});
