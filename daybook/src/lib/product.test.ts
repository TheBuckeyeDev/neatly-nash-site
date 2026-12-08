import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("the installed app and the phone page are named Neatly OS", () => {
  const named = [
    "../../capacitor.config.ts",
    "../../mobile/index.html",
    "../../ios/App/App/Info.plist",
    "../../android/app/src/main/res/values/strings.xml",
  ];
  for (const file of named) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal(text.includes("Sortlight"), false, file);
    assert.match(text, /Neatly OS/, file);
  }
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const manifest = readFileSync(new URL("../app/manifest.ts", import.meta.url), "utf8");
  assert.equal(screen.includes("Sortlight"), false);
  assert.equal(layout.includes("Sortlight"), false);
  assert.equal(manifest.includes("Sortlight"), false);
  assert.match(screen, /className="mark-neatly">neatly</);
  assert.match(screen, /className="mark-os">os</);
  assert.equal(screen.includes("mark-rule"), false);
  assert.equal(screen.includes("mark-business"), false);
  assert.match(layout, /title: PRODUCT_NAME/);
  assert.match(manifest, /name: PRODUCT_NAME/);
});
