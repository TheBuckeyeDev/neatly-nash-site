import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function rule(source: string, selector: string): string {
  let from = 0;
  while (from < source.length) {
    const at = source.indexOf(selector, from);
    assert.notEqual(at, -1, selector);
    const before = at === 0 ? "{" : source[at - 1];
    const rest = source.slice(at + selector.length);
    if (/[\s{},]/.test(before) && /^\s*\{/.test(rest)) {
      const open = source.indexOf("{", at);
      let depth = 0;
      let end = open;
      for (; end < source.length; end += 1) {
        if (source[end] === "{") depth += 1;
        else if (source[end] === "}") {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      return source.slice(open + 1, end);
    }
    from = at + selector.length;
  }
  assert.fail(selector);
}

function prop(body: string, name: string): string {
  const found = body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`));
  assert.ok(found, name);
  return found[1].trim();
}

test("sections sit 48px apart on cream, with a tan rule and the same type", () => {
  const root = rule(css, ":root");
  assert.equal(prop(root, "--cream"), "#FBF7EE");
  assert.equal(prop(root, "--bark"), "#63421F");
  assert.equal(prop(root, "--melon"), "#F2C9A0");
  assert.equal(prop(root, "--sage"), "#A9C0B4");
  assert.equal(prop(root, "--tan"), "#C68A50");
  assert.equal(prop(root, "--paper"), "var(--cream)");
  assert.equal(prop(root, "--ink"), "var(--bark)");
  assert.equal(prop(root, "--card"), "var(--cream)");
  assert.match(css, /(?:^|\n)body \{\s*background:\s*var\(--cream\);\s*color:\s*var\(--bark\);/);

  const split = rule(css, ".band + .band");
  assert.equal(prop(split, "margin-top"), "24px");
  assert.equal(prop(split, "padding-top"), "24px");
  assert.equal(prop(split, "border-top"), "1px solid var(--tan)");
  assert.match(css, /\.home\.banded,\s*\.today\.banded\s*\{[^}]*gap:\s*0/);

  assert.equal(prop(rule(css, ".band-label"), "font-size"), "0.8rem");
  assert.equal(prop(rule(css, ".band-label"), "letter-spacing"), "0.14em");
  assert.equal(prop(rule(css, ".today h2"), "font-size"), "2.25rem");
  assert.equal(prop(rule(css, ".book-total p:first-child"), "font-size"), "1.6rem");
  assert.equal(prop(rule(css, ".photo-start strong"), "font-size"), "1.2rem");
  assert.equal(prop(rule(css, ".home-block h3"), "font-size"), "0.8rem");
});

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(fore: string, back: string): number {
  const lum = (hex: string) => {
    const raw = hex.replace("#", "");
    return 0.2126 * linear(parseInt(raw.slice(0, 2), 16)) + 0.7152 * linear(parseInt(raw.slice(2, 4), 16)) + 0.0722 * linear(parseInt(raw.slice(4, 6), 16));
  };
  const lighter = Math.max(lum(fore), lum(back));
  const darker = Math.min(lum(fore), lum(back));
  return (lighter + 0.05) / (darker + 0.05);
}

test("muted client text on the cream page meets 4.5:1", () => {
  const root = rule(css, ":root");
  assert.equal(prop(root, "--muted"), "var(--sage-os)");
  const ratio = contrast(prop(root, "--sage-os"), prop(root, "--cream"));
  assert.ok(ratio >= 4.5, `sage-os on cream is ${ratio.toFixed(2)}`);
  assert.match(rule(css, "button.client-row p"), /color:\s*var\(--muted\)/);
  assert.doesNotMatch(css, /#90877b/i);
});

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, end);
  return source.slice(from, to);
}

/** Each marker opens its own section, in order. */
function ownBands(source: string, markers: string[]) {
  let after = 0;
  for (const marker of markers) {
    const at = source.indexOf(marker, after);
    assert.ok(at > after, marker);
    const band = source.lastIndexOf('className="band"', at);
    assert.ok(band > after, `${marker} has its own section`);
    after = at;
  }
}

test("Today, Clients, Money, and Settings use the same section break", () => {
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const today = between(screen, "function Today(", "function DayRow");
  assert.match(today, /className="today banded page-frame"/);
  ownBands(today, ["Also", "Bookings", "Someone new"]);
  assert.match(today, /Finish visit/);
  assert.equal(today.includes("Price a job"), false);
  assert.match(today, /Calendar/);
  assert.match(today, /Texts and calls/);
  assert.match(today, /Marketing/);
  assert.match(today, /Reviews/);

  const clients = between(screen, 'const stages = book.stages.filter', "function ClientForm");
  ownBands(clients, ["clients", 'aria-label="Find a client"', "Add a client"]);
  assert.match(clients, /className="today banded page-frame"/);

  const money = between(screen, "function MoneyHub", "function SettingsHub");
  assert.match(money, /className="today banded"/);
  assert.match(money, /Invoices/);
  assert.match(money, /Income and expenses/);
  assert.match(money, /Tax time export/);
  const settings = between(screen, "function SettingsHub", "function JobsPanel");
  assert.match(settings, /className="today banded"/);
  assert.match(settings, /Day rate/);
  assert.match(settings, /Team/);
  assert.match(settings, /onClick=\{onConnections\}[\s\S]*<strong>Connections<\/strong>/);
  assert.match(screen, /onConnections=\{openConnections\}/);

  const jobs = between(screen, "function JobsPanel", "function ToolLinks");
  assert.match(jobs, /onOpenConnections=\{onOpenConnections\}/);
  const links = between(screen, "function ToolLinks", "function BookPicture");
  assert.match(links, /onClick=\{onOpenConnections\}/);
});

test("the tabs are Today, Price a job, Clients, Money, and Settings", () => {
  const tabs = readFileSync(new URL("../components/tabs.tsx", import.meta.url), "utf8");
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(tabs, /Today[\s\S]*Price a job[\s\S]*Clients[\s\S]*Money[\s\S]*Settings/);
  assert.equal(tabs.includes('label: "Home"'), false);
  assert.equal(tabs.includes('label: "Business"'), false);
  assert.match(page, /raw === "today" \? "flat"/);
  assert.match(page, /raw === "business" \? "money"/);
  assert.match(page, /asked \?\? "flat"/);
  assert.equal(page.includes('"settings"'), false);
});

test("dollar amounts use Jost, a step heavier; screen headlines stay Cormorant", () => {
  for (const selector of [".figure", ".price", ".day-card .money", ".tune-up-price .money", ".book-total p:first-child", ".draft-range", ".quote-sum"]) {
    const body = rule(css, selector);
    assert.match(body, /font-family:\s*var\(--font-body\)/, selector);
    assert.match(body, /font-weight:\s*600/, selector);
  }
  assert.match(css, /\.book-row b \{ font-family: var\(--font-body\); font-weight: 600;/);
  assert.match(rule(css, "h1, h2, h3"), /font-family:\s*var\(--font-display\)/);
  assert.match(rule(css, ".today h2"), /font-family:\s*var\(--font-display\)/);
  assert.match(rule(css, ".figure-extras"), /font-family:\s*var\(--font-body\)/);
  assert.match(rule(css, ".figure-extras"), /font-weight:\s*500/);

  const sheet = readFileSync(new URL("../components/estimate.module.css", import.meta.url), "utf8");
  assert.match(rule(sheet, ".total"), /font-family:\s*Jost/);
  assert.equal(prop(rule(sheet, ".total"), "font-weight"), "600");
  assert.match(rule(sheet, ".business"), /Cormorant Garamond/);
  assert.match(rule(sheet, ".breakdown"), /font-family:\s*Jost/);

  const drawn = readFileSync(new URL("../components/estimate.tsx", import.meta.url), "utf8");
  assert.match(drawn, /write\(estimate\.business, `500 76px \$\{kit\.display\}`/);
  assert.match(drawn, /write\(estimate\.total, `600 132px \$\{kit\.body\}`/);
});

test("the wordmark and the phone tab bar padding stay as they are", () => {
  const words = rule(css, ".mark-os");
  assert.equal(prop(words, "font-weight"), "500");
  assert.equal(prop(words, "letter-spacing"), "0.12em");
  assert.equal(prop(words, "line-height"), "1");
  assert.equal(prop(rule(css, ".mark-line"), "color"), "var(--bark)");
  assert.equal(css.includes(".mark-rule"), false);

  const mobile = css.slice(css.indexOf("@media (max-width: 800px)"));
  const tabs = rule(mobile, ".tabs");
  assert.equal(prop(tabs, "padding"), "8px 8px calc(8px + env(safe-area-inset-bottom))");
  assert.doesNotMatch(mobile, /\.top-home \.brand \.mark \{ display: none/);
  assert.equal(prop(rule(mobile, ".top .mark"), "font-size"), "17px");
});
