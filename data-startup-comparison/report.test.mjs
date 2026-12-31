import assert from "node:assert/strict";
import test from "node:test";
import { compare } from "./report.mjs";

function group(version, bin) {
  const counts = Array(12001).fill(0);
  counts[bin] = 100;
  return { version, counts, missing: 3 };
}

test("a slower second player has a positive change in milliseconds", () => {
  const result = compare({ player: "Web", groups: [group("old", 4), group("new", 7)] });
  assert.deepEqual(result.before, { version: "old", views: 100, missing: 3, p95Ms: 200 });
  assert.equal(result.changeMs, 150);
  assert.deepEqual(result.resampledRangeMs, [150, 150]);
});

test("the 95th view sets p95 and a repeated calculation uses the same draws", () => {
  const before = group("old", 5);
  before.counts[5] = 95;
  before.counts[9] = 5;
  const input = { player: "Web", groups: [before, group("new", 4)] };
  const result = compare(input);
  assert.equal(result.changeMs, -50);
  assert.deepEqual(result.resampledRangeMs, [-250, -50]);
  assert.deepEqual(compare(input), result);
});

test("refuses a truncated or excessive group before resampling", () => {
  const bad = group("old", 5);
  bad.counts[6] = 100_000;
  const run = () => compare({ player: "Web", groups: [bad, group("new", 6)] });
  assert.throws(run, /group size/);
  bad.counts.pop();
  assert.throws(run, /histogram/);
});
