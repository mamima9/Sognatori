import test from "node:test";
import assert from "node:assert/strict";
import { disposeSognatoreRiggedModel } from "../src/lib/adventureSognatoreRig.js";

test("rig disposal releases each shared skeleton exactly once", () => {
  let disposed = 0;
  const skeleton = { dispose() { disposed += 1; } };
  const model = { traverse(callback) { callback({ skeleton }); callback({ skeleton }); } };
  assert.equal(disposeSognatoreRiggedModel(model), true);
  assert.equal(disposed, 1);
});
