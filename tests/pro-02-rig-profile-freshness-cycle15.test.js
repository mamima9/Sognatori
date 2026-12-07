import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature rig dimensions are isolated between generated instances", () => {
  const character = { id: "talpitrippa", nome: "Talpitrippa", tipo: "Natura" };
  const first = getSognatoreRigProfile(character);
  const expected = getSognatoreRigProfile(character).torso;
  first.torso[0] = 999;
  assert.deepEqual(getSognatoreRigProfile(character).torso, expected);
  assert.equal(getSognatoreRigProfile(character).assetStatus, "procedural-rig");
});