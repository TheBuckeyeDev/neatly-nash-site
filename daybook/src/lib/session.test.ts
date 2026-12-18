import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { DELETE, POST } from "../app/api/session/route.ts";
import { PGlite } from "@electric-sql/pglite";
import { sealPassword } from "./auth.ts";
import { openBook } from "./book.ts";
import { CRITICAL_SCHEMA_SQL, ensureBookSchema, sql } from "./db.ts";
import { SESSION_COOKIE, openSession, organizerViewer } from "./session.ts";
import { SESSION_FLAG, serverSessionOn } from "./session-flag.ts";
import { PRODUCT_NAME } from "./product.ts";
import { requireViewer } from "./viewer.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

test("the sign-in flag is only the marker cookie", () => {
  assert.equal(serverSessionOn(""), false);
  assert.equal(serverSessionOn("other=1"), false);
  assert.equal(serverSessionOn(`${SESSION_FLAG}=1`), true);
  assert.equal(serverSessionOn(`a=b; ${SESSION_FLAG}=1`), true);
});

test("a server sign-in opens an empty phone and leaves a different account alone", async () => {
  const sealed = await sealPassword("tidy-nest-book");
  const phone = openBook(memory());
  const adopted = phone.takeServerLogin({ username: "Krista", ...sealed });
  assert.equal("error" in adopted, false);
  if ("error" in adopted) return;
  assert.equal(adopted.signedIn, adopted.crew[0]?.id);
  assert.equal(adopted.crew[0]?.username, "krista");
  assert.equal(adopted.sample, false);
  assert.equal(adopted.clients.length, 0);

  const busy = openBook(memory());
  const other = await sealPassword("other-book-1");
  busy.takeServerLogin({ username: "ann", ...other });
  busy.saveClient({ name: "Sam Reyes", phone: "6155550100", email: "", town: "Franklin", source: "" });
  const blocked = busy.takeServerLogin({ username: "krista", ...sealed });
  assert.deepEqual(blocked, { error: "This phone already has an account. Log in with it." });
  assert.equal(busy.load().clients[0]?.name, "Sam Reyes");
});

test("a sign-in creates a server session another browser can use", { timeout: 60_000 }, async () => {
  const name = `krista${Date.now().toString(36)}`;
  const password = "tidy-nest-book";
  const opened = await openSession(name, password, true);
  assert.equal("error" in opened, false);
  if ("error" in opened) return;

  const stored = await sql<{ password_hash: string }>("select password_hash from organizer_logins where username = $1", [name]);
  assert.equal(stored[0]?.password_hash.includes(password), false);
  assert.equal(stored[0]?.password_hash.length, 64);

  const wrong = await openSession(name, "other-book-1", false);
  assert.equal("error" in wrong && wrong.status, 401);
  const fresh = await openSession(`nobody${Date.now().toString(36)}`, password, false);
  assert.equal("error" in fresh && fresh.status, 401);
  const taken = await openSession(name, "other-book-1", true);
  assert.equal("error" in taken && taken.status, 409);

  const again = await openSession(name, password, false);
  assert.equal("token" in again, true);
  if (!("token" in again)) return;
  const authed = await requireViewer(new Request("https://app.example/api/share", { headers: { cookie: `${SESSION_COOKIE}=${again.token}` } }));
  assert.equal(authed instanceof Response, false);
  if (authed instanceof Response) return;
  assert.equal(authed.sub, `organizer:${name}`);
  assert.equal(authed.kind, "person");

  const previous = process.env.NETLIFY;
  process.env.NETLIFY = "true";
  try {
    const signedOut = await requireViewer(new Request("https://app.example/api/pay"));
    assert.ok(signedOut instanceof Response);
    if (!(signedOut instanceof Response)) return;
    assert.equal(signedOut.status, 401);
    const body = (await signedOut.json()) as { error?: string };
    assert.equal(body.error, `Sign in to use ${PRODUCT_NAME}.`);
  } finally {
    if (previous === undefined) delete process.env.NETLIFY;
    else process.env.NETLIFY = previous;
  }

  const response = await POST(
    new Request("http://127.0.0.1:3000/api/session", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.44" },
      body: JSON.stringify({ username: name, password, enroll: false }),
    }),
  );
  assert.equal(response.status, 200);
  const cookies = response.headers.getSetCookie();
  assert.ok(cookies.some((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`) && cookie.includes("HttpOnly")));
  assert.ok(cookies.some((cookie) => cookie.startsWith(`${SESSION_FLAG}=1`) && !cookie.includes("HttpOnly")));
  const token = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`))?.split(";")[0]?.slice(SESSION_COOKIE.length + 1) ?? "";
  const ended = await DELETE(new Request("http://127.0.0.1:3000/api/session", { headers: { cookie: `${SESSION_COOKIE}=${token}` } }));
  assert.equal(ended.status, 200);
  assert.equal(await organizerViewer(new Request("https://app.example/api/share", { headers: { cookie: `${SESSION_COOKIE}=${token}` } })), null);

  await sql("drop table if exists organizer_sessions");
  await sql("drop table if exists organizer_logins");
  await ensureBookSchema();
  const after = await openSession(`nobody${Date.now().toString(36)}`, "not-the-password", false);
  assert.equal("error" in after && after.status, 401);
  assert.match("error" in after ? after.error : "", /username or password doesn't match/i);
});

test("the sign-in tables can be created twice on an empty database", async () => {
  const db = new PGlite();
  await db.exec(CRITICAL_SCHEMA_SQL);
  await db.exec(CRITICAL_SCHEMA_SQL);
  const rows = await db.query<{ username: string }>("select username from organizer_logins where username = $1", ["organizer"]);
  assert.equal(rows.rows.length, 0);
});

const UNAVAILABLE_CHECK = `
const { POST } = await import("./src/app/api/session/route.ts");
async function post(enroll) {
  const response = await POST(new Request("http://127.0.0.1:3000/api/session", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.60" },
    body: JSON.stringify({ username: enroll ? "casey-new" : "casey-qa", password: "not-the-one", enroll }),
  }));
  const payload = await response.json();
  return { status: response.status, error: payload.error };
}
const login = await post(false);
const created = await post(true);
process.stdout.write(JSON.stringify({
  login: login.status,
  loginError: login.error,
  created: created.status,
  createdError: created.error,
}));
`;

test("a published host with no database does not return 500", async () => {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const child = spawn(
    process.execPath,
    ["--experimental-strip-types", "--import", "./scripts/resolve-ts.mjs", "--input-type=module", "--eval", UNAVAILABLE_CHECK],
    {
      cwd: root,
      env: { ...process.env, NETLIFY: "true", DATABASE_URL: "", DATABASE_URL_UNPOOLED: "" },
    },
  );
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk: Buffer) => {
    out += chunk.toString();
  });
  child.stderr.on("data", (chunk: Buffer) => {
    err += chunk.toString();
  });
  const code = await new Promise<number>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  assert.equal(code, 0, err);
  const body = JSON.parse(out) as { login: number; loginError: string; created: number; createdError: string };
  assert.equal(body.login, 401);
  assert.match(body.loginError, /username or password doesn't match/i);
  assert.equal(body.created, 503);
  assert.match(body.createdError, /isn't available/i);
  assert.equal(out.includes("DATABASE_URL"), false);
  assert.match(err, /DATABASE_URL is not set/);
});

test("a short password is rejected before the book rate limit runs", async () => {
  const response = await POST(
    new Request("http://127.0.0.1:3000/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "ab", password: "short", enroll: false }),
    }),
  );
  assert.equal(response.status, 400);
  const body = (await response.json()) as { error?: string };
  assert.match(body.error ?? "", /at least 3/i);
});
