import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature characters retain distinct silhouette metadata without claiming sculpted GLBs", () => {
  const mole = getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" });
  const candy = getSognatoreRigProfile({ id: "moci-moci", nome: "Moci Moci", tipo: "Dolce" });
  assert.equal(mole.assetStatus, "procedural-rig");
  assert.equal(candy.assetStatus, "procedural-rig");
  assert.equal(mole.appendage, "mole");
  assert.equal(candy.appendage, "candy");
  assert.notDeepEqual(mole.torso, candy.torso);
  mole.torso[0] = 999;
  assert.notEqual(getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" }).torso[0], 999);
});