#!/usr/bin/env node
// Fails the marketing build if PLACEHOLDER or Nicholas appears in public HTML.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const bad = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "scripts" || name === "netlify") continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      walk(path);
      continue;
    }
    if (!name.endsWith(".html")) continue;
    const text = readFileSync(path, "utf8");
    if (text.includes("PLACEHOLDER") || text.includes("Nicholas")) {
      bad.push(relative(root, path));
    }
  }
}

walk(root);

if (bad.length > 0) {
  console.error("Trust check failed: PLACEHOLDER or Nicholas in public HTML:");
  for (const file of bad) console.error(`  ${file}`);
  process.exit(1);
}

console.log("Trust check passed: no PLACEHOLDER or Nicholas in public HTML.");
