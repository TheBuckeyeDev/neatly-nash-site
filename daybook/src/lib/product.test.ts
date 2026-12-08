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
  assert.match(screen, /className="mark-line"/);
  assert.match(screen, /M212 702Q512 730 812 702/);
  const mark = screen.slice(screen.indexOf("function Mark("), screen.indexOf("function FirstRun("));
  const neatlyAt = mark.indexOf('className="mark-neatly"');
  const lineAt = mark.indexOf('className="mark-line"');
  const osAt = mark.indexOf('className="mark-os"');
  assert.ok(neatlyAt !== -1 && lineAt !== -1 && osAt !== -1);
  assert.ok(neatlyAt < lineAt && lineAt < osAt, "sage os is painted over the tan curve, and neatly stays above both");
  assert.equal(mark.includes("neatly os"), false);
  assert.equal(screen.includes("mark-rule"), false);
  assert.equal(screen.includes("mark-business"), false);
  assert.match(layout, /title: PRODUCT_NAME/);
  assert.match(manifest, /name: PRODUCT_NAME/);
  const plist = readFileSync(new URL("../../ios/App/App/Info.plist", import.meta.url), "utf8");
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>Neatly OS<\/string>/);
  assert.match(plist, /<key>CFBundleName<\/key>\s*<string>Neatly OS<\/string>/);
  assert.match(plist, /<key>NSCameraUsageDescription<\/key>\s*<string>[^<]*Neatly OS[^<]*<\/string>/);
  assert.match(plist, /<key>NSPhotoLibraryUsageDescription<\/key>\s*<string>[^<]*Neatly OS[^<]*<\/string>/);
  assert.match(plist, /<key>NSMicrophoneUsageDescription<\/key>\s*<string>[^<]*Neatly OS[^<]*<\/string>/);
});

test("the wordmark copies the site logo's type, weight, color, and line", () => {
  const site = readFileSync(new URL("../../../static/css/style.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const siteLogo = site.match(/\.logo span \{([^}]+)\}/)?.[1] ?? "";
  const appWords = app.match(/\.mark-neatly,\s*\.mark-os \{([^}]+)\}/)?.[1] ?? "";
  for (const declaration of ["font-weight: 200", "line-height: 1.15", "letter-spacing: .3em", "text-indent: .3em"]) {
    const normalized = declaration.replace(": .", ": 0.");
    assert.match(siteLogo, new RegExp(declaration.replace(".", "\\.")), `site logo ${declaration}`);
    assert.match(appWords, new RegExp(normalized.replace(".", "\\.")), `app wordmark ${declaration}`);
  }
  assert.match(siteLogo, /font-family: var\(--font-label\)/);
  assert.match(appWords, /font-family: var\(--font-logo\)/);
  assert.match(site, /\.logo \{[^}]*gap: 2px/);
  assert.match(app, /\.mark \{[^}]*gap: 2px/);
  assert.match(site, /\.logo \.logo-neatly \{ color: var\(--bark\)/);
  assert.match(site, /\.logo \.logo-nash \{ color: var\(--sage-deep\)/);
  assert.match(app, /\.mark-neatly \{ color: var\(--bark\); grid-row: 1;/);
  assert.match(app, /\.mark-os \{ color: var\(--sage-deep\); justify-self: center;[^}]*grid-row: 2/);
  assert.match(app, /\.mark-line \{[^}]*grid-row: 2;[^}]*color: var\(--tan\)/);
  assert.equal(app.includes(".mark-rule"), false);
  assert.equal(app.includes("width: 42%"), false);
  assert.match(app, /\.tabs \{[\s\S]*?padding: 8px 8px calc\(8px \+ env\(safe-area-inset-bottom\)\)/);
});
