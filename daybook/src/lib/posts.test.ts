import assert from "node:assert/strict";
import test from "node:test";
import { deskPosts } from "./posts.ts";

test("marketing is three posts from the book", () => {
  const posts = deskPosts({
    town: "Franklin",
    room: "pantry",
    when: "Dec 9",
    reviewName: "Avery Quinn",
    reviewLine: "The pantry finally makes sense.",
    offerName: "Jordan Hale",
    offerAmount: "$1,050",
    offerRoom: "closet",
  });
  assert.equal(posts.length, 3);
  assert.match(posts[0]?.body ?? "", /Franklin pantry/);
  assert.match(posts[1]?.body ?? "", /pantry finally makes sense/);
  assert.match(posts[2]?.body ?? "", /Jordan Hale/);
  assert.equal(new Set(posts.map((post) => post.body)).size, 3);
});
