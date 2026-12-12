import assert from "node:assert/strict";
import test from "node:test";
import { PRODUCT_NAME } from "./product.ts";
import { requireViewer } from "./viewer.ts";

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
