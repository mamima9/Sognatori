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

test("all 64 entries receive stable individual anatomy and a type-specific body silhouette", () => {
  const profiles = ROSTER.map(getSognatoreRigProfile);
  assert.equal(new Set(profiles.map((profile) => profile.id)).size, 64);
  assert.ok(new Set(profiles.map((profile) => profile.body)).size >= 6);
  assert.ok(new Set(profiles.map((profile) => profile.appendage)).size >= 6);
  assert.ok(profiles.every((profile) => profile.seed > 0 && profile.torso.every((value) => value > 0)));
});

test("original artwork is passed into wild, selected and remote 3D character rigs", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /createSognatoreRiggedModel\(THREE,sognatore,\{targetHeight:1\.9,artworkTexture:texture\}\)/);
  assert.match(source, /createSognatoreRiggedModel\(THREE,avatarCharacter,\{targetHeight:2\.15,artworkTexture:texture\}\)/);
  assert.match(source, /targetHeight:2\.05,artworkTexture:texture/);
});

test("facial eye meshes are registered for blink animation after face creation", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  const eyes = source.indexOf('"eye-"+(side<0?"left":"right")');
  const animated = source.indexOf("const animatedDetails=head.children.filter");
  assert.ok(eyes >= 0 && animated > eyes, "eyes must exist before animated detail collection");
  assert.match(source, /part\.name\.startsWith\("eye-"\)/);
});

test("signature characters retain dedicated anatomy profiles", () => {
  const byId = Object.fromEntries(ROSTER.map((character) => [character.id, getSognatoreRigProfile(character)]));
  assert.equal(byId.talpitrippa.special, "mole");
  assert.equal(byId["moci-moci"].special, "candy");
  assert.equal(byId.piocino.special, "bird");
  assert.equal(byId.gunvallo.special, "elephant");
  assert.equal(byId.brama.special, "gem-demon");
  assert.equal(byId.lumen.special, "cat");
  assert.equal(byId.sanlegno.special, "flame-tree");
  assert.equal(byId.trix.special, "sprite");
});

test("the articulated walk cycle animates knee, ankle, hand and tail-tip joints", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /limbs\.left\.knee\.rotation\.x=recovery/);
  assert.match(source, /limbs\.right\.knee\.rotation\.x=/);
  assert.match(source, /limbs\.left\.ankle\.rotation\.x=/);
  assert.match(source, /limbs\.left\.hand\.rotation\.z=/);
  assert.match(source, /tailTipBone\.rotation\.x=/);
});


test("signature appendages and ornaments receive secondary animation", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /animatedDetails=head\.children\.filter/);
  assert.match(source, /part\.name\.includes\("wing"\)/);
  assert.match(source, /part\.name\.includes\("flame"\)/);
  assert.match(source, /part\.name\.includes\("candy"\)/);
  assert.match(source, /part\.name\.includes\("halo"\)/);
});

test("facial eyes and signature parts preserve their bind pose during animation", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /node\.userData\.baseRotationZ=node\.rotation\.z/);
  assert.match(source, /node\.userData\.baseScaleY=node\.scale\.y/);
  assert.match(source, /part\.name\.startsWith\("eye-"\)/);
  assert.match(source, /part\.userData\.baseRotationZ\+Math\.sin\(phase\)/);
});

test("the torso uses weighted skinning bound to chest and spine bones", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /new THREE\.SkinnedMesh\(torsoGeometrySkinned,main\)/);
  assert.match(source, /setAttribute\("skinIndex",new THREE\.Uint16BufferAttribute/);
  assert.match(source, /setAttribute\("skinWeight",new THREE\.Float32BufferAttribute/);
  assert.match(source, /chestIndex=bones\.indexOf\(chest\),spineIndex=bones\.indexOf\(spine\)/);
  assert.match(source, /torsoMesh\.bind\(skeleton\)/);
});

test("skin inverse bind matrices are calculated after rig world transforms", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.ok(source.indexOf("rig.updateMatrixWorld(true)") < source.indexOf("skeleton.calculateInverses()"));
  assert.ok(source.indexOf("skeleton.calculateInverses()") < source.indexOf("torsoMesh.bind(skeleton)"));
});

test("eye blinking uses a shared timed pulse instead of frame-random flicker", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /const blinkPhase=\(time\+p\.variation\*3\.1\)%4\.2/);
  assert.match(source, /const blinkAmount=blinkPhase<\.16\?Math\.sin\(\(blinkPhase\/\.16\)\*Math\.PI\):0/);
  assert.match(source, /baseScaleY\*\(1-\.88\*blinkAmount\)/);
});
