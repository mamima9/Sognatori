import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("mutating one generated rig profile cannot alter the next profile", () => {
  const character = { id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" };
  const first = getSognatoreRigProfile(character);
  first.torso[0] = 999;
  first.color = "#000000";
  const next = getSognatoreRigProfile(character);
  assert.notEqual(next.torso[0], 999);
  assert.equal(next.color, "#9a8064");
  assert.equal(next.assetStatus, "procedural-rig");
});