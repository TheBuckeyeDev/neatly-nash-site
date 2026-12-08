import assert from "node:assert/strict";
import test from "node:test";
import { isProductName, PRODUCT_NAME } from "./product.ts";

test("the product name is Neatly OS, and older names still stay off a client's page", () => {
  assert.equal(PRODUCT_NAME, "Neatly OS");
  assert.equal(isProductName("Neatly OS"), true);
  assert.equal(isProductName("  neatly os "), true);
  assert.equal(isProductName("Sortlight"), true);
  assert.equal(isProductName("daybook"), true);
  assert.equal(isProductName("Neatly Nash"), false);
  assert.equal(isProductName(""), false);
  assert.equal(isProductName(undefined), false);
});
