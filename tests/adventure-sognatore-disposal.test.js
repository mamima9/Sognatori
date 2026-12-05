import test from "node:test";
import assert from "node:assert/strict";
import { disposeSognatoreRiggedModel } from "../src/lib/adventureSognatoreRig.js";

test("rig disposal releases each unique geometry and material once", () => {
  let geometryDisposals = 0;
  let materialDisposals = 0;
  const geometry = { dispose() { geometryDisposals += 1; } };
  const material = { dispose() { materialDisposals += 1; } };
  const nodes = [{ geometry, material }, { geometry, material: [material] }];
  const model = { traverse(callback) { nodes.forEach(callback); } };
  assert.equal(disposeSognatoreRiggedModel(model), true);
  assert.equal(geometryDisposals, 1);
  assert.equal(materialDisposals, 1);
  assert.equal(disposeSognatoreRiggedModel(null), false);
});
