import test from "node:test";
import assert from "node:assert/strict";
import { ROSTER } from "../src/lib/sognatoriData.js";
import { getSognatoreRigProfile, getSognatoreRigBoneNames } from "../src/lib/adventureSognatoreRig.js";

test("the 64 official identities receive stable individual rig profiles", () => {
  const profiles = ROSTER.map(getSognatoreRigProfile);
  assert.equal(profiles.length, 64);
  assert.equal(new Set(profiles.map((profile) => profile.id)).size, 64);
  assert.ok(profiles.every((profile) => profile.name && profile.type && profile.torso.length === 3));
});

test("each official Sognatore rig exposes named articulated body bones", () => {
  const required = ["hips", "spine", "chest", "neck", "head", "left-shoulder", "left-elbow", "left-hand", "right-shoulder", "right-elbow", "right-hand", "left-thigh", "left-knee", "left-ankle", "right-thigh", "right-knee", "right-ankle"];
  for (const character of ROSTER) {
    const names = getSognatoreRigBoneNames(character);
    assert.ok(required.every((name) => names.includes(name)), character.nome);
  }
});

test("the adventure scene no longer routes Sognatori through the extruded silhouette builder", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /createSognatoreRiggedModel/);
  assert.doesNotMatch(source, /createSognatoreExtrudedModel/);
  assert.match(source, /updateAnimation/);
});
