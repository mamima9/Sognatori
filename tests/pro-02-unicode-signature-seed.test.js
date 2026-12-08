import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";

test("signature rig seeds are deterministic for Unicode identifiers", () => {
  const character = { id: "sognatore-🦊", nome: "Sognatore", tipo: "Natura" };
  assert.equal(getSognatoreRigProfile(character).seed, getSognatoreRigProfile(character).seed);
  assert.notEqual(getSognatoreRigProfile(character).seed, getSognatoreRigProfile({ ...character, id: "sognatore-🐻" }).seed);
});
