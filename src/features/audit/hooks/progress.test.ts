import assert from "node:assert/strict";
import { test } from "node:test";
import { progressAt } from "./progress.ts";
import { ANALYSIS_FINISH_DELAY_MS, PROGRESS_FINISH_MS, STATUS_STEPS } from "./constants.ts";

test("advances continuously within each stage without reaching the next stage", () => {
  let from = 0;
  for (const step of [1, 2, 3] as const) {
    assert.equal(progressAt(step, from, 0), from);
    let last = from;
    for (const elapsed of [16, 32, 64, 1000, 3000, 15000, 60000, 120000]) {
      const current = progressAt(step, from, elapsed);
      assert.ok(current > last && current < STATUS_STEPS[step].limit);
      last = current;
    }
    from = progressAt(step, from, 1000);
  }
});

test("handles buffered steps and only reaches 100 after the report arrives", () => {
  assert.equal(progressAt(3, 0, 0), 0);
  assert.ok(progressAt(3, 0, 16) < 2);
  assert.ok(progressAt(3, 0, 600000) < 100);
  assert.ok(PROGRESS_FINISH_MS < ANALYSIS_FINISH_DELAY_MS);
  for (const from of [0, 15, 98]) {
    assert.equal(progressAt("done", from, 0), from);
    const middle = progressAt("done", from, PROGRESS_FINISH_MS / 2);
    assert.ok(middle > from && middle < 100);
    assert.equal(progressAt("done", from, PROGRESS_FINISH_MS), 100);
  }
});
