#!/usr/bin/env node
// Publish a minified, content-hashed marketing stylesheet and point HTML at it.
// Source stays at css/marketing.css. Netlify runs this after the trust check.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const source = readFileSync(join(root, "css/marketing.css"), "utf8");
const stripped = source.replace(/\/\*[\s\S]*?\*\//g, "");
const minified = stripped
  .replace(/\s+/g, " ")
  .replace(/\s*([{}:;,])\s*/g, "$1")
  .trim();
if ((stripped.match(/\{/g) || []).length !== (minified.match(/\{/g) || []).length) {
  console.error("CSS minify changed the rule count. Refusing to publish a hashed file.");
  process.exit(1);
}
const hash = createHash("sha256").update(minified).digest("hex").slice(0, 10);
const file = `marketing.${hash}.css`;
writeFileSync(join(root, "css", file), minified);

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "scripts" || name === "netlify") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path);
      continue;
    }
    if (!name.endsWith(".html")) continue;
    const text = readFileSync(path, "utf8");
    const next = text.replace(
      /(href=")(?:\.\.\/)?css\/marketing(?:\.[a-f0-9]+)?\.css(")/g,
      (match, open, close) => {
        const prefix = match.includes("../") ? "../" : "";
        return `${open}${prefix}css/${file}${close}`;
      }
    );
    if (next !== text) writeFileSync(path, next);
  }
}

walk(root);
const before = Buffer.byteLength(source);
const after = Buffer.byteLength(minified);
console.log(`Fingerprinted css/${file} (${before} bytes source, ${after} bytes minified).`);
