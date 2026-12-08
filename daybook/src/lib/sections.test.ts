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
  assert.equal(prop(root, "--paper"), "#fbf7ee");
  assert.equal(prop(root, "--ink"), "#3a2a18");
  assert.equal(prop(root, "--tan"), "#c68a50");
  assert.match(css, /(?:^|\n)body \{\s*background:\s*var\(--paper\);\s*color:\s*var\(--ink\);/);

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

test("the wordmark and the phone tab bar padding stay as they are", () => {
  const name = rule(css, ".mark-name");
  assert.equal(prop(name, "font-size"), "1.85rem");
  assert.equal(prop(name, "letter-spacing"), "0.12em");
  assert.equal(prop(name, "font-weight"), "200");
  const shelf = rule(css, ".mark-rule");
  assert.equal(prop(shelf, "height"), "2px");
  assert.equal(prop(shelf, "background"), "var(--tan)");
  assert.equal(prop(shelf, "width"), "42%");

  const mobile = css.slice(css.indexOf("@media (max-width: 800px)"));
  const tabs = rule(mobile, ".tabs");
  assert.equal(prop(tabs, "padding"), "8px 8px calc(8px + env(safe-area-inset-bottom))");
});
