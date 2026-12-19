import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function mediaBlocks(source: string, query: string): string[] {
  const blocks: string[] = [];
  let from = 0;
  while (from < source.length) {
    const start = source.indexOf(query, from);
    if (start < 0) break;
    const open = source.indexOf("{", start);
    let depth = 0;
    let end = open;
    for (; end < source.length; end += 1) {
      if (source[end] === "{") depth += 1;
      else if (source[end] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    blocks.push(source.slice(open + 1, end));
    from = end + 1;
  }
  return blocks;
}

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

function pieces(value: string): string[] {
  const parts: string[] = [];
  let i = 0;
  while (i < value.length) {
    if (value.startsWith("calc(", i)) {
      let depth = 0;
      let j = i;
      for (; j < value.length; j += 1) {
        if (value[j] === "(") depth += 1;
        else if (value[j] === ")") {
          depth -= 1;
          if (depth === 0) {
            j += 1;
            break;
          }
        }
      }
      parts.push(value.slice(i, j));
      i = j;
    } else if (/\s/.test(value[i])) i += 1;
    else {
      let j = i;
      while (j < value.length && !/\s/.test(value[j])) j += 1;
      parts.push(value.slice(i, j));
      i = j;
    }
  }
  return parts;
}

function paddingY(value: string): { top: number; bottom: number; safe: boolean } {
  const parts = pieces(value);
  const top = parts[0] ?? "";
  const bottom = parts.length >= 3 ? parts[2] : top;
  const read = (part: string) => {
    const calc = part.match(/^calc\((\d+)px \+ env\(safe-area-inset-bottom\)\)$/);
    if (calc) return { px: Number(calc[1]), safe: true };
    const plain = part.match(/^(\d+)px$/);
    assert.ok(plain, part);
    return { px: Number(plain[1]), safe: false };
  };
  const start = read(top);
  const end = read(bottom);
  return { top: start.px, bottom: end.px, safe: end.safe };
}

test("the price stays pinned on Price a job", () => {
  const pin = rule(css, ".quote-pin");
  assert.match(pin, /position:\s*sticky/);
  assert.match(pin, /background:\s*var\(--paper\)/);
  assert.match(pin, /top:\s*0/);
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const quote = screen.slice(screen.indexOf("function QuotePanel"), screen.indexOf("function ClientPhone"));
  const room = quote.indexOf("The room");
  const full = quote.indexOf("How full");
  const who = quote.indexOf("Who is coming");
  const name = quote.indexOf("Name and save");
  assert.ok(room > 0 && full > room && who > full && name > who);
  assert.ok(quote.indexOf('className="quote-pin"') < room);
  assert.ok(quote.indexOf('className="figure"') > quote.indexOf('className="quote-pin"'));
});

test("the last phone control sits above the tab bar, with room to tap it", () => {
  const mobile = mediaBlocks(css, "max-width: 800px").join("\n");
  const reserved = mobile.match(/--tab-bar:\s*calc\((\d+)px \+ env\(safe-area-inset-bottom\)\)/);
  const above = mobile.match(/--above-tabs:\s*(\d+)px/);
  assert.ok(reserved, "--tab-bar");
  assert.ok(above, "--above-tabs");

  const tabs = rule(mobile, ".tabs");
  const link = rule(mobile, ".tabs a");
  const icon = rule(mobile, ".tab-icon");
  assert.match(tabs, /position:\s*fixed/);
  assert.match(tabs, /bottom:\s*0/);
  assert.match(tabs, /border-top:\s*1px/);

  const tabsPad = paddingY(prop(tabs, "padding"));
  const linkPad = paddingY(prop(link, "padding"));
  assert.equal(tabsPad.safe, true);
  const gap = Number(prop(link, "gap").replace("px", ""));
  const minHeight = Number(prop(link, "min-height").replace("px", ""));
  const font = Number(prop(link, "font-size").replace("rem", "")) * 16;
  const line = Number(prop(link, "line-height"));
  const iconHeight = Number(prop(icon, "height").replace("px", ""));
  const linkHeight = Math.max(minHeight, linkPad.top + iconHeight + gap + font * line + linkPad.bottom);
  const bar = tabsPad.top + linkHeight + tabsPad.bottom + 1;

  assert.ok(Number(reserved[1]) >= Math.ceil(bar - 1e-6), `reserved ${reserved[1]}px for a ${bar}px bar`);
  assert.ok(Number(above[1]) >= 16, "gap above the bar");
  assert.match(mobile, /\.app:has\(\.tabs\)\s*\{[^}]*padding-bottom:\s*calc\(var\(--tab-bar\) \+ var\(--above-tabs\)\)/);
  assert.match(rule(mobile, ".app:not(.quoting) .commit"), /bottom:\s*var\(--tab-bar\)/);
  assert.match(rule(mobile, ".rates-save"), /bottom:\s*var\(--tab-bar\)/);
});
