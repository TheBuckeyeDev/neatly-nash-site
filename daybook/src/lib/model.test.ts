import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SYSTEM_PROMPT, fillFromModel, modelConfigured, parsePhotos, readWithModel } from "./model.ts";
import { readNote } from "./note.ts";

const jpeg = `data:image/jpeg;base64,${"A".repeat(40)}`;

test("a jpeg data url is accepted", () => {
  const parsed = parsePhotos([jpeg]);
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  assert.equal(parsed.images.length, 1);
});

test("a photo that is not an image is refused", () => {
  const parsed = parsePhotos(["https://example.com/room.jpg"]);
  assert.equal("error" in parsed, true);
});

test("more than four photos is refused", () => {
  const parsed = parsePhotos([jpeg, jpeg, jpeg, jpeg, jpeg]);
  assert.equal("error" in parsed, true);
});

test("no photos is an empty list", () => {
  const parsed = parsePhotos(undefined);
  assert.deepEqual(parsed, { images: [] });
});

test("the prompt keeps 'no dollar price', asks for tasks, and leaves rooms empty when unsure", () => {
  assert.match(SYSTEM_PROMPT, /Do not invent a client, a town, a date, or a dollar price\./);
  assert.match(SYSTEM_PROMPT, /leave spaceIds empty when unsure/);
  assert.match(SYSTEM_PROMPT, /"tasks":\[\]/);
  assert.doesNotMatch(SYSTEM_PROMPT, /day rate|\$\d/);
});

test("an unsure photo waits for her tap, and a note alone keeps her rooms", () => {
  const empty = readNote("", []);
  assert.deepEqual(fillFromModel(empty, { service: "reset", spaceIds: [], tasks: ["donate"] }, true).spaceIds, []);
  assert.equal(fillFromModel(empty, { service: "reset", spaceIds: [] }, false).spaceIds, undefined);
  const sure = fillFromModel(empty, { service: "reset", spaceIds: ["pantry"], tasks: ["contain"] }, true);
  assert.deepEqual(sure.spaceIds, ["pantry"]);
  assert.deepEqual(sure.tasks, ["contain"]);
  assert.equal(fillFromModel(empty, "not json", true).spaceIds, undefined);
});

test("the read route refuses a photo instead of sending it", () => {
  const route = readFileSync(new URL("../app/api/read/route.ts", import.meta.url), "utf8");
  assert.match(route, /A photo is priced on this phone\. This version does not send it to a cloud reader\./);
  assert.match(route, /readWithModel\(note, \[\], towns, local\)/);
  assert.doesNotMatch(route, /photos\.images,/);
});

test("a photo is not sent even when a key is set", async () => {
  const saved = {
    url: process.env.DAYBOOK_AI_BASE_URL,
    key: process.env.DAYBOOK_AI_KEY,
    model: process.env.DAYBOOK_AI_MODEL,
  };
  const realFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    throw new Error("no network in tests");
  }) as typeof fetch;
  try {
    process.env.DAYBOOK_AI_BASE_URL = "https://api.example.com/v1";
    process.env.DAYBOOK_AI_KEY = "test-key";
    process.env.DAYBOOK_AI_MODEL = "test-model";
    assert.equal(modelConfigured(), true);
    assert.equal(await readWithModel("Packed pantry.", [jpeg], [], readNote("Packed pantry.", [])), null);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = realFetch;
    if (saved.url === undefined) delete process.env.DAYBOOK_AI_BASE_URL;
    else process.env.DAYBOOK_AI_BASE_URL = saved.url;
    if (saved.key === undefined) delete process.env.DAYBOOK_AI_KEY;
    else process.env.DAYBOOK_AI_KEY = saved.key;
    if (saved.model === undefined) delete process.env.DAYBOOK_AI_MODEL;
    else process.env.DAYBOOK_AI_MODEL = saved.model;
  }
});

test("the cloud stays off without a key, and nothing is sent", async () => {
  const saved = { url: process.env.DAYBOOK_AI_BASE_URL, key: process.env.DAYBOOK_AI_KEY };
  const realFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    throw new Error("no network in tests");
  }) as typeof fetch;
  try {
    process.env.DAYBOOK_AI_BASE_URL = "https://api.example.com/v1";
    delete process.env.DAYBOOK_AI_KEY;
    assert.equal(modelConfigured(), false);
    assert.equal(await readWithModel("Packed pantry.", [jpeg], [], readNote("Packed pantry.", [])), null);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = realFetch;
    if (saved.url === undefined) delete process.env.DAYBOOK_AI_BASE_URL;
    else process.env.DAYBOOK_AI_BASE_URL = saved.url;
    if (saved.key === undefined) delete process.env.DAYBOOK_AI_KEY;
    else process.env.DAYBOOK_AI_KEY = saved.key;
  }
});

test("a photo that arrives with camera metadata is stripped before it goes anywhere", () => {
  const exif = [0xff, 0xe1, 0x00, 0x0e, ...[..."Exif\0\0GPS:36"].map((char) => char.charCodeAt(0))];
  const bytes = Uint8Array.from([0xff, 0xd8, ...exif, 0xff, 0xda, 0x00, 0x02, 0x01, 0xff, 0xd9]);
  const dirty = `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
  const parsed = parsePhotos([dirty]);
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  assert.equal(Buffer.from(parsed.images[0].split(",")[1], "base64").includes(Buffer.from("GPS")), false);
});
