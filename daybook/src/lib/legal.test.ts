import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PRIVACY, TERMS } from "./legal.ts";

test("privacy and terms name the camera, photos, and a helper, and invent no price", () => {
  const privacy = PRIVACY.paragraphs.join(" ");
  const terms = TERMS.paragraphs.join(" ");
  assert.match(privacy, /photo/i);
  assert.match(privacy, /not served on a web link/i);
  assert.match(privacy, /Look around/i);
  assert.match(privacy, /Neatly OS/);
  assert.match(privacy, /hash/);
  assert.match(terms, /consent/i);
  assert.match(terms, /Photos are not included/i);
  assert.match(terms, /helper/i);
  assert.match(terms, /free/i);
  assert.match(terms, /apple\.com\/legal/);
  assert.doesNotMatch(`${privacy} ${terms}`, /lorem|ipsum|\$4\.99|555-01/i);
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const legal = readFileSync(new URL("../components/legal.tsx", import.meta.url), "utf8");
  assert.match(screen, /LegalScreen/);
  assert.match(screen, /LegalLinks/);
  assert.match(legal, /Privacy/);
  assert.match(legal, /Terms/);
});
