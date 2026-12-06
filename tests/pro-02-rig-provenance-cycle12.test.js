import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature character profiles are stable and never mislabel procedural rigs as sculpted assets", () => {
  for (const [id, type] of [["talpitrippa", "Natura"], ["moci-moci", "Dolce"]]) {
    const first = getSognatoreRigProfile({ id, nome: id, tipo: type });
    const second = getSognatoreRigProfile({ id, nome: id, tipo: type });
    assert.equal(first.assetStatus, "procedural-rig");
    assert.equal(first.hasSignatureGeometry, true);
    assert.deepEqual(first.torso, second.torso);
    assert.equal(first.appendage, second.appendage);
  }
});