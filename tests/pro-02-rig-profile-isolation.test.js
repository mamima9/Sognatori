import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature rig profiles are fresh values and keep procedural provenance explicit", () => {
  for (const [id, tipo] of [["talpitrippa", "Natura"], ["moci-moci", "Dolce"]]) {
    const first = getSognatoreRigProfile({ id, nome: id, tipo });
    const second = getSognatoreRigProfile({ id, nome: id, tipo });
    assert.equal(first.assetStatus, "procedural-rig");
    assert.deepEqual(first, second);
    first.torso[0] = 123456;
    assert.notEqual(getSognatoreRigProfile({ id, nome: id, tipo }).torso[0], 123456);
  }
});