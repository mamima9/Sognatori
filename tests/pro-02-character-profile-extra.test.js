import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature profiles remain deterministic and disclose procedural asset status", () => {
  for (const [id, special] of [["talpitrippa", "mole"], ["moci-moci", "candy"]]) {
    const character = { id, nome: id, tipo: "Natura" };
    const first = getSognatoreRigProfile(character);
    const second = getSognatoreRigProfile(character);
    assert.equal(first.special, special);
    assert.equal(first.assetStatus, "procedural-rig");
    assert.deepEqual(first, second);
  }
});
