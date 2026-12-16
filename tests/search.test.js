import { test } from "node:test";
import assert from "node:assert/strict";
import { matchSearch } from "../extension/search.js";

const deck = { title: "Q3 board deck", host: "docs.example.com" };

test("a search marks where it matched, ignoring case", () => {
  assert.deepEqual(matchSearch("BOARD", deck), { title: [[3, 8]], host: [] });
  assert.deepEqual(matchSearch("example", deck), { title: [], host: [[5, 12]] });
  assert.equal(matchSearch("invoice", deck), null);
});

test("an empty search matches everything and marks nothing", () => {
  assert.deepEqual(matchSearch("  ", deck), { title: [], host: [] });
});

test("accents don't stop a match, and the marks still line up", () => {
  const menu = { title: "Crème brûlée at Café Zoë", host: "zoë.example" };
  assert.deepEqual(matchSearch("cafe", menu), { title: [[16, 20]], host: [] });
  assert.deepEqual(matchSearch("BRULEE", menu), { title: [[6, 12]], host: [] });
  assert.deepEqual(matchSearch("Zoé", { title: "Zoe's notes", host: "" }), { title: [[0, 3]], host: [] });
});

test("every word must match, in any order, in the title or the host", () => {
  assert.deepEqual(matchSearch("deck q3", deck), { title: [[0, 2], [9, 13]], host: [] });
  assert.deepEqual(matchSearch("docs  deck", deck), { title: [[9, 13]], host: [[0, 4]] });
  assert.equal(matchSearch("deck invoice", deck), null);
});

test("a word with nothing left after folding is ignored, and overlapping marks join", () => {
  assert.deepEqual(matchSearch("deck ́", deck), { title: [[9, 13]], host: [] });
  assert.deepEqual(matchSearch("boar oard", deck), { title: [[3, 8]], host: [] });
});

test("a word's letters match in order anywhere in one field", () => {
  assert.deepEqual(matchSearch("qbd", deck), { title: [[0, 1], [3, 4], [9, 10]], host: [] });
  assert.deepEqual(matchSearch("dxc", deck), { title: [], host: [[0, 1], [6, 7], [13, 14]] });
  assert.equal(matchSearch("dbq", deck), null, "letters out of order");
  assert.equal(matchSearch("na", { title: "Notes", host: "acme.org" }), null, "n in the title, a in the host");
});

test("matches prefer the start of a word", () => {
  assert.deepEqual(matchSearch("it", { title: "edit item", host: "" }), { title: [[5, 7]], host: [] });
  assert.deepEqual(matchSearch("it", { title: "edit", host: "" }), { title: [[2, 4]], host: [] });
  assert.deepEqual(matchSearch("bt", { title: "about bits", host: "" }), { title: [[6, 7], [8, 9]], host: [] });
});

test("a plain substring wins over scattered letters", () => {
  assert.deepEqual(matchSearch("deck", { title: "Docs: edit check deck", host: "" }), { title: [[17, 21]], host: [] });
  assert.deepEqual(matchSearch("docs", { title: "Do cats sing", host: "docs.example.com" }), { title: [], host: [[0, 4]] });
});
