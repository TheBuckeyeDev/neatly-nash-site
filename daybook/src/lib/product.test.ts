import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { isProductName, PAGE_COLOR, PRODUCT_NAME, THEME_COLOR, VALUE_HEADLINES, VALUE_LINE, VALUE_SUBHEAD } from "./product.ts";

test("the product name is Neatly OS, and older names still stay off a client's page", () => {
  assert.equal(PRODUCT_NAME, "Neatly OS");
  assert.equal(isProductName("Neatly OS"), true);
  assert.equal(isProductName("  neatly os "), true);
  assert.equal(isProductName("Sortlight"), true);
  assert.equal(isProductName("daybook"), true);
  assert.equal(isProductName("Neatly Nash"), false);
  assert.equal(isProductName(""), false);
  assert.equal(isProductName(undefined), false);
  assert.equal(VALUE_LINE, "Run your organizing business from your phone.");
  assert.deepEqual([...VALUE_HEADLINES], ["Run your organizing business", "from your phone."]);
  assert.equal(VALUE_SUBHEAD, "Snap a photo of the room, get a price, collect a deposit, and the date is yours.");
  assert.equal(THEME_COLOR, "#F2C9A0");
  assert.equal(PAGE_COLOR, "#FBF7EE");
  assert.doesNotMatch(VALUE_LINE, /\u2014/);
  assert.doesNotMatch(VALUE_LINE, /runs the book/i);
  assert.doesNotMatch(VALUE_LINE, /reads the room/i);
  assert.doesNotMatch(VALUE_SUBHEAD, /runs the book/i);
  assert.doesNotMatch(VALUE_SUBHEAD, /reads the room/i);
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
  assert.match(screen, /className="mark-word"/);
  assert.match(screen, /className="mark-neatly">neatly</);
  assert.match(screen, /className="mark-os">os</);
  assert.match(screen, /className="mark-line"/);
  assert.match(screen, /function GateShell\(/);
  assert.match(screen, /className="gate-bar"/);
  assert.match(screen, /className=\{hero \? "gate-hero" : "gate-body"\}/);
  assert.doesNotMatch(screen, /const Tag = onSubmit/);
  assert.doesNotMatch(screen, /The price for the work/);
  assert.match(screen, /M212 702Q512 736 812 702/);
  const mark = screen.slice(screen.indexOf("function Mark("), screen.indexOf("function FirstRun("));
  const neatlyAt = mark.indexOf('className="mark-neatly"');
  const lineAt = mark.indexOf('className="mark-line"');
  const osAt = mark.indexOf('className="mark-os"');
  assert.ok(neatlyAt !== -1 && lineAt !== -1 && osAt !== -1);
  assert.ok(neatlyAt < osAt && osAt < lineAt, "inline lockup: bark neatly, sage os, bark signature");
  assert.match(mark, /mark-neatly">neatly<\/span> <span className="mark-os">os</);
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

test("the wordmark copies the marketing inline lockup's type, weight, color, and line", () => {
  const site = readFileSync(new URL("../../../neatlyos/css/marketing.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const appWords = app.match(/\.mark-neatly,\s*\.mark-os \{([^}]+)\}/)?.[1] ?? "";
  for (const declaration of ["font-weight: 500", "line-height: 1", "letter-spacing: 0.12em", "text-indent: 0"]) {
    assert.match(appWords, new RegExp(declaration.replaceAll(".", "\\.")), `app wordmark ${declaration}`);
  }
  assert.match(site, /\.lockup-neatly,\s*\.lockup-os \{[\s\S]*?letter-spacing: 0\.12em/);
  assert.match(app, /\.mark-word \{[\s\S]*?gap: 0\.28em/);
  assert.match(appWords, /font-family: var\(--font-logo\)/);
  assert.match(site, /\.lockup-neatly \{ color: var\(--bark\)/);
  assert.match(site, /\.lockup-os \{[\s\S]*?color: var\(--sage-os\)/);
  assert.match(app, /\.mark-neatly \{ color: var\(--bark\)/);
  assert.match(app, /\.mark-os \{[\s\S]*?color: var\(--sage-os\)/);
  assert.match(app, /\.mark-line \{[\s\S]*?color: var\(--bark\)/);
  assert.match(app, /\.gate-headline \{[\s\S]*?font-size: 36px/);
  assert.doesNotMatch(app, /\.gate-choices \.primary, \.gate-choices \.secondary \{ width: 100%/);
  assert.match(app, /\.gate-home \.primary[\s\S]*?background: var\(--bark\)/);
  assert.match(app, /\.gate-home \.secondary,\s*\.gate-screen \.secondary \{[\s\S]*?background: transparent/);
  assert.match(app, /\.gate-hero \{[\s\S]*?background: var\(--melon\)/);
  assert.match(app, /\.gate-bar \{[\s\S]*?background: var\(--cream\)/);
  assert.match(app, /\.gate-foot \{[\s\S]*?background: var\(--cream\)/);
  assert.match(app, /\.gate-screen input \{[\s\S]*?background: var\(--cream\)/);
  assert.match(app, /\.gate-screen input \{[\s\S]*?border: 1px solid var\(--tan\)/);
  const migrate = readFileSync(new URL("../../scripts/migrate.mjs", import.meta.url), "utf8");
  assert.match(migrate, /could not connect; site build continues/);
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
  assert.match(manifest, /src: "\/icon-maskable-512\.png", sizes: "512x512", type: "image\/png", purpose: "maskable"/);
  assert.equal(/icon-maskable\.png"/.test(manifest), false);
  assert.match(layout, /url: "\/neatly-os-icon\.svg", type: "image\/svg\+xml"/);
  assert.match(layout, /url: "\/favicon-32\.png", sizes: "32x32", type: "image\/png"/);
  assert.match(layout, /url: "\/apple-touch-icon\.png", sizes: "180x180", type: "image\/png"/);
  assert.match(layout, /url: "\/icon-192\.png", sizes: "192x192", type: "image\/png"/);
  assert.match(layout, /url: "\/icon-512\.png", sizes: "512x512", type: "image\/png"/);
  assert.equal(layout.includes("favicon.ico"), false);
  assert.match(layout, /shortcut:/);
  assert.match(mobile, /rel="shortcut icon" href="\/favicon-32\.png"/);
  assert.match(mobile, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
  assert.match(mobile, /rel="icon" href="\/neatly-os-icon\.svg"/);
  assert.match(mobile, /rel="icon" href="\/favicon-32\.png"/);
  assert.match(mobile, /rel="icon" href="\/icon-192\.png"/);
  assert.equal(mobile.includes("favicon.ico"), false);
  assert.match(mobile, /name="theme-color" content="#F2C9A0"/);

  const png = (name: string) => readFileSync(new URL(`../../public/${name}`, import.meta.url));
  const size = (bytes: Buffer) => ({ w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) });
  for (const [name, w, h] of [
    ["icon-192.png", 192, 192],
    ["icon-512.png", 512, 512],
    ["icon-maskable-512.png", 512, 512],
    ["favicon-32.png", 32, 32],
    ["apple-touch-icon.png", 180, 180],
  ] as const) {
    const bytes = png(name);
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", name);
    assert.deepEqual(size(bytes), { w, h }, name);
  }
  assert.ok(readFileSync(new URL("../app/icon.png", import.meta.url)).equals(png("icon-512.png")));
  assert.ok(readFileSync(new URL("../app/apple-icon.png", import.meta.url)).equals(png("apple-touch-icon.png")));
  assert.match(readFileSync(new URL("../../public/neatly-os-icon.svg", import.meta.url), "utf8"), /^<svg /);
  assert.equal(existsSync(new URL("../../public/favicon.ico", import.meta.url)), false);
  assert.equal(existsSync(new URL("../../public/icon-maskable.png", import.meta.url)), false);
  assert.equal(existsSync(new URL("../app/favicon.ico", import.meta.url)), false);
  const iconSet = readFileSync(new URL("../../ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json", import.meta.url), "utf8");
  assert.match(iconSet, /neatly-os-icon-1024\.png/);
  const appIcon = readFileSync(new URL("../../ios/App/App/Assets.xcassets/AppIcon.appiconset/neatly-os-icon-1024.png", import.meta.url));
  assert.deepEqual(size(appIcon), { w: 1024, h: 1024 });
  assert.equal(appIcon[25], 2, "app icon is opaque RGB");

  assert.match(worker, /const CACHE = "neatly-os-static-v7"/);
  assert.equal(worker.includes("sortlight-static"), false);
  assert.equal(worker.includes("sortlight-shell"), false);
  assert.match(worker, /const SHELL = "neatly-os-shell-v1"/);
  assert.equal(worker.includes("favicon.ico"), false);
  assert.match(worker, /pathname === "\/favicon-32\.png"/);
  assert.match(worker, /pathname === "\/neatly-os-icon\.svg"/);
  assert.match(worker, /pathname === "\/apple-touch-icon\.png"/);
});

test("the marketing page hands a username to the app and keeps each shot distinct", () => {
  const home = readFileSync(new URL("../../../neatlyos/index.html", import.meta.url), "utf8");
  const login = readFileSync(new URL("../../../neatlyos/login/index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../../../neatlyos/css/marketing.css", import.meta.url), "utf8");
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(home, /class="lockup-stack"/);
  assert.match(home, /<h1><span class="h1-line">Run your organizing business<\/span><span class="h1-line">from your phone\.<\/span><\/h1>/);
  assert.match(home, /<p class="lede">Snap a photo of the room, get a price, collect a deposit, and the date is yours\.<\/p>/);
  assert.match(home, /og:title" content="Neatly OS: Run your organizing business from your phone\."/);
  assert.match(home, /og:description" content="Snap a photo of the room, get a price, collect a deposit, and the date is yours\. Free while we build it\. No credit card needed\."/);
  assert.match(home, /og:image" content="https:\/\/neatlyos\.com\/assets\/og-share-v4\.png"/);
  assert.doesNotMatch(home, /We take the busywork/);
  assert.doesNotMatch(home, /Software for home/);
  assert.doesNotMatch(home, /is software/);
  assert.doesNotMatch(home, /runs the book/);
  assert.doesNotMatch(home, /run the book/);
  assert.doesNotMatch(home, /reads the room/);
  const organizers = readFileSync(new URL("../../../neatlyos/for-organizers/index.html", import.meta.url), "utf8");
  assert.match(organizers, /For home organizers/);
  assert.match(organizers, /Keep a copy/);
  assert.match(organizers, /saved a Keep a copy file/);
  assert.doesNotMatch(organizers, /Removing the clutter from running your business\./);
  assert.doesNotMatch(organizers, /runs the book/);
  assert.doesNotMatch(organizers, /run the book/);
  assert.doesNotMatch(organizers, /reads the room/);
  assert.match(home, /class="hero-sheet"/);
  assert.doesNotMatch(home, /You edit before it goes out/);
  assert.match(home, /Try it free/);
  assert.doesNotMatch(home, /collect the deposit/);
  assert.doesNotMatch(home, /Everything else/);
  assert.equal(home.includes("lockup-mark"), false);
  assert.match(css, /\.lockup-neatly,\s*\.lockup-os \{[^}]*font-weight: 500/);
  assert.match(home, /rel="icon" href="\/neatly-os-icon\.svg"/);
  assert.match(home, /rel="icon" href="\/favicon-32\.png"/);
  assert.equal(home.includes("favicon.ico"), false);
  assert.doesNotMatch(home, /card-deposit\.png/);
  const shots = [...home.matchAll(/src="(img\/[^"]+\.png)"/g)].map((match) => match[1]);
  assert.equal(new Set(shots).size, shots.length);
  assert.ok(shots.every((src) => src.startsWith("img/") && !src.includes("card-")));
  assert.match(login, /name="username"/);
  assert.doesNotMatch(login, /type="password"/);
  assert.match(login, /Continue opens the app with your username filled in/);
  assert.match(css, /--cream:/);
  assert.match(css, /background: var\(--cream\)/);
  assert.match(page, /initialUsername/);
  assert.doesNotMatch(page, /password/);
  assert.match(home, /class="loop-figure loop-amount"/);
  assert.match(home, /class="loop-figure loop-amount">\$1,350</);
  assert.match(home, /Mark deposit paid/);
  assert.match(css, /\.loop-figure \{[^}]*font-family:\s*"Jost"/);
  assert.match(css, /\.loop-figure\.loop-amount \{[^}]*font-weight:\s*600/);
  assert.match(css, /\.loop-money \{[^}]*font-family:\s*"Jost"/);
  assert.match(css, /\.loop-money \{[^}]*font-weight:\s*600/);
  assert.match(css, /\.loop-muted \{[^}]*font-family:\s*"Jost"/);
  assert.match(css, /h1 \{[^}]*Cormorant Garamond/);
});

test("the home screen name is Neatly OS, not the long page title", () => {
  const home = readFileSync(new URL("../../../neatlyos/index.html", import.meta.url), "utf8");
  const manifest = JSON.parse(readFileSync(new URL("../../../neatlyos/manifest.webmanifest", import.meta.url), "utf8"));
  assert.match(home, /<meta name="apple-mobile-web-app-title" content="Neatly OS">/);
  assert.match(home, /<meta name="application-name" content="Neatly OS">/);
  assert.match(home, /<link rel="manifest" href="\/manifest\.webmanifest">/);
  assert.equal(manifest.name, "Neatly OS");
  assert.equal(manifest.short_name, "Neatly OS");
  assert.equal(manifest.name.includes(":"), false);
  assert.equal(manifest.short_name.includes(":"), false);
  assert.ok(manifest.short_name.length <= 12);
});
