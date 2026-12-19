import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TOUR_BEATS, TOUR_KEY, markTourSeen, tourSeen } from "./tour.ts";

test("the tour is four beats and stays off the book", () => {
  assert.equal(TOUR_BEATS.length, 4);
  assert.deepEqual(
    TOUR_BEATS.map((beat) => beat.title),
    ["The room", "How full", "Who is coming", "Name and save"],
  );
  const text = TOUR_BEATS.map((beat) => `${beat.title} ${beat.line}`).join(" ");
  assert.doesNotMatch(text, /—|run the book/i);
  assert.equal(TOUR_KEY.includes("job"), false);

  const memory = new Map<string, string>();
  const store = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
  };
  assert.equal(tourSeen(store), false);
  markTourSeen(store);
  assert.equal(tourSeen(store), true);
  assert.deepEqual([...memory.keys()], [TOUR_KEY]);
  assert.equal(tourSeen({ getItem: () => { throw new Error("private"); } }), true);
});

test("Skip and Done both dismiss the tour, and Price a job is where it opens", () => {
  const tour = readFileSync(new URL("../components/tour.tsx", import.meta.url), "utf8");
  const book = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  assert.match(tour, /Skip/);
  assert.match(tour, /Done/);
  assert.match(tour, /markTourSeen/);
  assert.match(book, /<PriceTour/);
  assert.doesNotMatch(readFileSync(new URL("./book.ts", import.meta.url), "utf8"), new RegExp(TOUR_KEY));
});
