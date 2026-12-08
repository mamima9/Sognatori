import test from "node:test";
import assert from "node:assert/strict";
import { disposeSognatoreRiggedModel } from "../src/lib/adventureSognatoreRig.js";

test("shared skeleton resources are disposed exactly once across multiple skinned meshes", () => {
  let calls = 0;
  const skeleton = { dispose() { calls += 1; } };
  const geometry = { dispose() {} };
  const material = { dispose() {} };
  const model = { traverse(callback) {
    callback({ skeleton, geometry, material });
    callback({ skeleton, geometry, material });
  } };
  assert.equal(disposeSognatoreRiggedModel(model), true);
  assert.equal(calls, 1);
});
