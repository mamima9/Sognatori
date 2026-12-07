import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";
test("rig profile and torso dimensions are immutable snapshots", () => {
  const profile = getSognatoreRigProfile({ id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" });
  assert.equal(Object.isFrozen(profile), true);
  assert.equal(Object.isFrozen(profile.torso), true);
  assert.equal(profile.assetStatus, "procedural-rig");
});