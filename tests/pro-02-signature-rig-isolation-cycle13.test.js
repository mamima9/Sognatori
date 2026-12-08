import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature rig profiles are deterministic and character-specific", () => {
  const first = getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" });
  const again = getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" });
  const other = getSognatoreRigProfile({ id: "moci-moci", nome: "Moci Moci", tipo: "Dolce" });
  assert.deepEqual(first, again);
  assert.equal(first.appendage, "mole");
  assert.equal(other.appendage, "candy");
  assert.notEqual(first.color, other.color);
  assert.equal(first.assetStatus, "procedural-rig");
});