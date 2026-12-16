import { test } from "node:test";
import assert from "node:assert/strict";
import { jumpLabels } from "../extension/jump-keys.js";

test("while the rows fit, each gets one key, in the keys' order", () => {
  assert.deepEqual(jumpLabels("asd", 3), ["a", "s", "d"]);
  assert.deepEqual(jumpLabels("asd", 2), ["a", "s"]);
  assert.deepEqual(jumpLabels("asd", 0), []);
});

test("with more rows than keys, the first rows keep single keys and the rest get two keys led by the keys not used alone", () => {
  assert.deepEqual(jumpLabels("asd", 4), ["a", "s", "da", "ds"]);
  assert.deepEqual(jumpLabels("asd", 6), ["a", "sa", "ss", "sd", "da", "ds"]);
});

test("at most keys² rows get a label, and no label begins another", () => {
  const keys = "asdfghjkl";
  for (let count = 0; count <= 90; count++) {
    const labels = jumpLabels(keys, count);
    assert.equal(labels.length, Math.min(count, 81), `${count} rows`);
    assert.ok(labels.every((label) => label.length <= 2), `${count} rows: one or two keys`);
    const beginsAnother = labels.find((label) => labels.some((other) => other !== label && other.startsWith(label)));
    assert.equal(beginsAnother, undefined, `${count} rows: no label begins another`);
    assert.equal(new Set(labels).size, labels.length, `${count} rows: no label twice`);
  }
});
