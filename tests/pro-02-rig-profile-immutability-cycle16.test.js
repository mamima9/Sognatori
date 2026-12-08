import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("each rig profile returns independent dimensions while retaining procedural provenance", () => {
  const character = { id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" };
  const first = getSognatoreRigProfile(character);
  const second = getSognatoreRigProfile(character);
  assert.notEqual(first, second);
  assert.notEqual(first.torso, second.torso);
  assert.equal(first.assetStatus, "procedural-rig");
  first.torso[0] += 0.25;
  assert.notEqual(first.torso[0], second.torso[0]);
});
