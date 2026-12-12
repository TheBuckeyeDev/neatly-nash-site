import assert from "node:assert/strict";
import test from "node:test";
import { deskPosts, revealPair } from "./posts.ts";

test("marketing is three posts from the book", () => {
  const posts = deskPosts({
    town: "Franklin",
    room: "pantry",
    when: "Dec 9",
    reviewLine: "The pantry finally makes sense.",
    offerAmount: "$1,050",
    offerRoom: "closet",
    offerTown: "Nashville",
  });
  assert.equal(posts.length, 3);
  assert.match(posts[0]?.body ?? "", /Franklin pantry/);
  assert.match(posts[1]?.body ?? "", /pantry finally makes sense/);
  assert.equal(posts[2]?.body, "A Nashville closet is open at $1,050. Half holds the day.");
  assert.doesNotMatch(posts.map((post) => post.body).join("\n"), /Avery|Jordan/);
  const named = deskPosts({ reviewName: "Avery Quinn", reviewLine: "Avery Quinn said the pantry finally makes sense." });
  assert.doesNotMatch(named[1]?.body ?? "", /Avery Quinn/);
  assert.match(named[1]?.body ?? "", /pantry finally makes sense/);
  assert.equal(new Set(posts.map((post) => post.body)).size, 3);
});

test("an after photo is placed on the post instead of only being named", () => {
  const pair = revealPair(
    [{ id: "job-1", photoRelease: "post_no_names", checklist: [{ afterId: "after-1" }] }],
    [{ jobId: "job-1", imageIds: ["before-1"] }],
  );
  assert.deepEqual(pair, { beforeId: "before-1", afterId: "after-1" });
  const posts = deskPosts({ town: "Franklin", room: "pantry", reveal: true, photos: pair });
  assert.equal(posts[0]?.beforeId, "before-1");
  assert.equal(posts[0]?.afterId, "after-1");
  assert.doesNotMatch(posts[0]?.body ?? "", /ready to post/);
});
