import assert from "node:assert/strict";
import test from "node:test";
import { BookUnavailableError } from "./book-error.ts";
import { PRODUCT_NAME } from "./product.ts";
import { BOOK_UNAVAILABLE, bookFailed, bookFailureDetail, requireViewer } from "./viewer.ts";

test("requireViewer asks a visitor to sign in instead of returning unauthorized", async () => {
  const previous = process.env.NETLIFY;
  process.env.NETLIFY = "true";
  try {
    const result = await requireViewer(new Request("http://localhost/api/share"));
    assert.ok(result instanceof Response);
    assert.equal(result.status, 401);
    const body = (await result.json()) as { error?: string; reason?: string };
    assert.equal(body.error, `Sign in to use ${PRODUCT_NAME}.`);
    assert.equal(body.reason, undefined);
  } finally {
    if (previous === undefined) delete process.env.NETLIFY;
    else process.env.NETLIFY = previous;
  }
});

test("a book failure logs the database code and hides the connection string", async () => {
  const lines: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    const error = Object.assign(new Error("connect postgres://organizer:secret@db.example/book failed"), { code: "42P01" });
    const response = bookFailed(error);
    assert.equal(response.status, 500);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, "The book server failed. Try again.");
    assert.match(lines.join("\n"), /42P01/);
    assert.match(lines.join("\n"), /postgres:\/\/redacted/);
    assert.equal(lines.join("\n").includes("secret"), false);
    assert.equal(bookFailureDetail(error).includes("secret"), false);
  } finally {
    console.error = original;
  }
});

test("a missing book database is 503, not an unhandled 500", async () => {
  const lines: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    const response = bookFailed(new BookUnavailableError("DATABASE_URL is not set on this host."));
    assert.equal(response.status, 503);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, BOOK_UNAVAILABLE);
    assert.equal(JSON.stringify(body).includes("DATABASE_URL"), false);
    assert.match(lines.join("\n"), /DATABASE_URL is not set/);
  } finally {
    console.error = original;
  }
});
