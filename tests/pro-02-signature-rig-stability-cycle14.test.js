import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature characters retain distinct silhouette profiles across calls", () => {
  const mole = getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" });
  const candy = getSognatoreRigProfile({ id: "moci-moci", nome: "Moci Moci", tipo: "Dolce" });
  const again = getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" });
  assert.equal(mole.special, "mole");
  assert.equal(candy.special, "candy");
  assert.notEqual(mole.appendage, candy.appendage);
  assert.deepEqual(mole.torso, again.torso);
  assert.equal(mole.hasSignatureGeometry, true);
  assert.equal(candy.hasSignatureGeometry, true);
});