import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { EMPTY, helperEmpty, isOneLine } from "./empty.ts";

test("every empty screen answers the next question in one line", () => {
  const lines = [...Object.values(EMPTY), helperEmpty("Krista")];
  for (const line of lines) {
    assert.equal(isOneLine(line), true, line);
    assert.doesNotMatch(line, /lorem|ipsum|TODO|example\.com|555-01/i);
  }
  const home = readFileSync(new URL("../components/home.tsx", import.meta.url), "utf8");
  const book = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  assert.match(home, /EMPTY\.home/);
  assert.match(book, /EMPTY\.bookings/);
  assert.match(book, /EMPTY\.clientJob/);
});
