import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { isProductName, PAGE_COLOR, PRODUCT_NAME, THEME_COLOR, VALUE_LINE } from "./product.ts";

test("the product name is Neatly OS, and older names still stay off a client's page", () => {
  assert.equal(PRODUCT_NAME, "Neatly OS");
  assert.equal(isProductName("Neatly OS"), true);
  assert.equal(isProductName("  neatly os "), true);
  assert.equal(isProductName("Sortlight"), true);
  assert.equal(isProductName("daybook"), true);
  assert.equal(isProductName("Neatly Nash"), false);
  assert.equal(isProductName(""), false);
  assert.equal(isProductName(undefined), false);
  assert.equal(VALUE_LINE, "The price for the work, said in the room.");
  assert.equal(THEME_COLOR, "#F2C9A0");
  assert.equal(PAGE_COLOR, "#FBF7EE");
  assert.doesNotMatch(VALUE_LINE, /\u2014/);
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
  assert.match(layout, /themeColor: THEME_COLOR/);
  assert.match(layout, /src="\/opening\.js"/);
  assert.match(manifest, /name: PRODUCT_NAME/);
  assert.match(manifest, /theme_color: THEME_COLOR/);
  assert.match(manifest, /background_color: PAGE_COLOR/);
  const watch = readFileSync(new URL("../../public/opening.js", import.meta.url), "utf8");
  assert.match(watch, /data-opening-retry/);
  assert.match(watch, /2500/);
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
  const top = app.match(/\.top \{([^}]+)\}/)?.[1] ?? "";
  assert.equal(/position:\s*sticky/.test(top), false, "header logo must scroll away, not drag");
});

test("a desktop pin uses the home screen icon", () => {
  const manifest = readFileSync(new URL("../app/manifest.ts", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const mobile = readFileSync(new URL("../../mobile/index.html", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  assert.match(manifest, /src: "\/icon-192\.png", sizes: "192x192", type: "image\/png", purpose: "any"/);
  assert.match(manifest, /src: "\/icon-512\.png", sizes: "512x512", type: "image\/png", purpose: "any"/);
  assert.match(manifest, /src: "\/icon-maskable\.png", sizes: "512x512", type: "image\/png", purpose: "maskable"/);
  assert.match(layout, /url: "\/favicon\.ico"/);
  assert.match(layout, /url: "\/apple-touch-icon\.png", sizes: "180x180", type: "image\/png"/);
  assert.match(layout, /url: "\/icon-192\.png", sizes: "192x192", type: "image\/png"/);
  assert.match(layout, /url: "\/icon-512\.png", sizes: "512x512", type: "image\/png"/);
  assert.match(layout, /shortcut:/);
  assert.match(mobile, /rel="shortcut icon" href="\/favicon\.ico"/);
  assert.match(mobile, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
  assert.match(mobile, /rel="icon" href="\/favicon\.ico"/);
  assert.match(mobile, /rel="icon" href="\/icon-192\.png"/);
  assert.match(mobile, /name="theme-color" content="#F2C9A0"/);

  const png = (name: string) => readFileSync(new URL(`../../public/${name}`, import.meta.url));
  const size = (bytes: Buffer) => ({ w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) });
  for (const [name, w, h] of [
    ["icon-192.png", 192, 192],
    ["icon-512.png", 512, 512],
    ["icon-maskable.png", 512, 512],
    ["apple-touch-icon.png", 180, 180],
  ] as const) {
    const bytes = png(name);
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", name);
    assert.deepEqual(size(bytes), { w, h }, name);
  }
  assert.ok(readFileSync(new URL("../app/icon.png", import.meta.url)).equals(png("icon-512.png")));
  assert.ok(readFileSync(new URL("../app/apple-icon.png", import.meta.url)).equals(png("apple-touch-icon.png")));
  const favicon = readFileSync(new URL("../../public/favicon.ico", import.meta.url));
  assert.equal(existsSync(new URL("../app/favicon.ico", import.meta.url)), false);
  assert.equal(favicon.readUInt16LE(0), 0);
  assert.equal(favicon.readUInt16LE(2), 1);
  const count = favicon.readUInt16LE(4);
  const widths = Array.from({ length: count }, (_, i) => favicon[6 + i * 16] || 256);
  assert.ok(widths.includes(32) && widths.includes(256), widths.join(","));

  assert.match(worker, /const CACHE = "neatly-os-static-v4"/);
  assert.equal(worker.includes("sortlight-static"), false);
  assert.match(worker, /pathname === "\/favicon\.ico"/);
  assert.match(worker, /pathname === "\/apple-touch-icon\.png"/);
});

test("the marketing page hands a username to the app and keeps each shot distinct", () => {
  const home = readFileSync(new URL("../../../neatlyos/index.html", import.meta.url), "utf8");
  const login = readFileSync(new URL("../../../neatlyos/login/index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../../../neatlyos/css/site.css", import.meta.url), "utf8");
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(home, /You do the work\. Neatly OS runs the book\./);
  assert.match(home, /home organizers and house cleaners/);
  assert.match(home, /Already have an account\?/);
  assert.match(home, /Also used by stagers, move managers, and declutterers\./);
  assert.match(home, /Neatly Nash runs on Neatly OS/);
  assert.match(home, /\$1,050/);
  assert.match(home, /Get the app/);
  assert.match(home, /a sign-in on this phone/);
  assert.match(home, /every week, every other week, or every month/);
  assert.doesNotMatch(home, /do not get a separate login yet/);
  assert.doesNotMatch(home, /Weekly, every other week, and monthly repeats are not in this version/);
  assert.doesNotMatch(home, /card-deposit\.png/);
  const shots = [...home.matchAll(/src="(img\/[^"]+\.png)"/g)].map((match) => match[1]);
  assert.equal(new Set(shots).size, shots.length);
  assert.ok(shots.every((src) => src.startsWith("img/") && !src.includes("card-")));
  assert.match(login, /name="username"/);
  assert.doesNotMatch(login, /type="password"/);
  assert.match(css, /background: var\(--paper\)/);
  assert.doesNotMatch(css, /\.site-header \.login-link \{ display: none/);
  assert.match(page, /initialUsername/);
  assert.doesNotMatch(page, /password/);
});
