import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { ROSTER } from "../src/lib/sognatoriData.js";
import * as THREE from "three";
import { createSognatoreRiggedModel, getSognatoreRigProfile, getSognatoreRigBoneNames } from "../src/lib/adventureSognatoreRig.js";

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

test("Talpitrippa and Moci-Moci use distinct signature silhouettes instead of the generic Natura body", () => {
  const mole = getSognatoreRigProfile(ROSTER.find((character) => character.id === "talpitrippa"));
  const candy = getSognatoreRigProfile(ROSTER.find((character) => character.id === "moci-moci"));
  assert.equal(mole.body, "round");
  assert.equal(mole.appendage, "mole");
  assert.equal(mole.color, "#9a8064");
  assert.equal(candy.body, "round");
  assert.equal(candy.appendage, "candy");
  assert.equal(candy.color, "#e6a8c9");
  assert.notDeepEqual(mole.torso, candy.torso);
  const moleModel = createSognatoreRiggedModel(THREE, ROSTER.find((character) => character.id === "talpitrippa"));
  const candyModel = createSognatoreRiggedModel(THREE, ROSTER.find((character) => character.id === "moci-moci"));
  for (const name of ["mole-ear--1", "mole-ear-1", "mole-muzzle", "mole-cheek--1", "mole-cheek-1", "mole-nose", "mole-incisor--1", "mole-incisor-1", "mole-whisker--1", "mole-whisker-1", "mole-paw--1", "mole-paw-1", "mole-tail", "mole-tail-tip"]) assert.ok(moleModel.getObjectByName(name), name);
  assert.equal(moleModel.getObjectByName("mole-head-sculpt")?.geometry?.name, "mole-head");
  assert.equal(moleModel.getObjectByName("torso-skinned")?.geometry?.name, "mole-body-sculpt");
  moleModel.userData.updateAnimation(2.4, true, "walk");
  assert.ok(Number.isFinite(moleModel.userData.groundLift));
  assert.ok(moleModel.userData.groundLift >= 0);

  for (const name of ["candy-orb-0", "candy-orb-1", "candy-orb-2", "candy-wrapper-0", "candy-wrapper-1", "candy-wrapper-2"]) assert.ok(candyModel.getObjectByName(name), name);
  for (const model of [moleModel, candyModel]) {
    const materials = new Set();
    model.traverse((node) => {
      node.geometry?.dispose();
      if (node.material) for (const material of (Array.isArray(node.material) ? node.material : [node.material])) materials.add(material);
    });
    materials.forEach((material) => material.dispose());
  }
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

test("all 64 rigs use weighted SkinnedMesh geometry for the torso and eight limb segments", () => {
  const requiredMeshes = [
    "torso-skinned", "neck-skinned",
    "left-upper-arm-skinned", "left-forearm-skinned",
    "right-upper-arm-skinned", "right-forearm-skinned",
    "left-thigh-skinned", "left-shin-skinned",
    "right-thigh-skinned", "right-shin-skinned",
  ];
  for (const character of ROSTER) {
    const model = createSognatoreRiggedModel(THREE, character);
    const skinnedMeshes = [];
    model.traverse((node) => { if (node.isSkinnedMesh) skinnedMeshes.push(node); });
    assert.equal(skinnedMeshes.length, 10, character.nome);
    for (const name of requiredMeshes) {
      const mesh = model.getObjectByName(name);
      assert.ok(mesh?.isSkinnedMesh, `${character.nome}: ${name} must be a SkinnedMesh`);
      assert.ok(mesh.skeleton.bones.length >= 17, `${character.nome}: ${name} must bind to the full rig`);
      const weights = mesh.geometry.getAttribute("skinWeight");
      const indices = mesh.geometry.getAttribute("skinIndex");
      assert.ok(weights && indices, `${character.nome}: ${name} needs skin attributes`);
      for (let vertex = 0; vertex < weights.count; vertex++) {
        const total = weights.getX(vertex) + weights.getY(vertex) + weights.getZ(vertex) + weights.getW(vertex);
        assert.ok(Math.abs(total - 1) < 1e-5, `${character.nome}: ${name} vertex ${vertex} has invalid weights ${total}`);
        for (let channel = 0; channel < 4; channel++) {
          const weight = weights.getComponent(channel, vertex);
          const boneIndex = indices.getComponent(channel, vertex);
          if (weight > 0) assert.ok(boneIndex < mesh.skeleton.bones.length, `${character.nome}: ${name} references missing bone ${boneIndex}`);
        }
      }
    }
    const materials = new Set();
    model.traverse((node) => {
      node.geometry?.dispose();
      if (node.material) for (const material of (Array.isArray(node.material) ? node.material : [node.material])) materials.add(material);
    });
    materials.forEach((material) => material.dispose());
  }
});


test("the local player rig follows movement, jump state and facing direction", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /plane\.parent\.add\(sognatoreModel\)/);
  assert.match(source, /updateAnimation\?\.\(t\/1000,movingNow\|\|avatar\.position\.y>\.15\)/);
  assert.doesNotMatch(source, /characterModelRef\.current\.userData\?\.updateAnimation\?\.\(t\/1000,false\)/);
});


test("signature appendages have dedicated secondary animation channels", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /part\.name==="trunk"/);
  assert.match(source, /part\.name\.includes\("digging-claw"\)/);
  assert.match(source, /part\.name==="forehead-gem"/);
  assert.match(source, /part\.name==="antenna-orb"/);
  assert.match(source, /part\.name\.includes\("seedling-sprout"\)/);
});


test("all 64 rigs execute idle and locomotion animation without invalid transforms", () => {
  for (const character of ROSTER) {
    const model = createSognatoreRiggedModel(THREE, character);
    assert.equal(model.userData.modelKind, "individual-articulated-anatomy", character.nome);
    model.userData.updateAnimation(1.25, false);
    model.userData.updateAnimation(2.5, true);
    const bones = [];
    model.traverse((node) => { if (node.isBone) bones.push(node); });
    assert.ok(bones.length >= 17, character.nome);
    for (const bone of bones) {
      assert.ok(Number.isFinite(bone.rotation.x) && Number.isFinite(bone.rotation.y) && Number.isFinite(bone.rotation.z), character.nome + ":" + bone.name);
    }
    const materials = new Set();
    model.traverse((node) => {
      node.geometry?.dispose();
      if (node.material) for (const material of (Array.isArray(node.material) ? node.material : [node.material])) materials.add(material);
    });
    materials.forEach((material) => material.dispose());
  }
});


test("tail-capable rigs attach visible geometry to the animated tail-tip bone", () => {
  const tailCharacters = ROSTER.filter((character) => ["Marino", "Umami", "Natura", "Orso", "Demone"].includes(character.tipo));
  assert.ok(tailCharacters.length > 0);
  for (const character of tailCharacters) {
    const model = createSognatoreRiggedModel(THREE, character);
    const tip = model.getObjectByName("tail-tip");
    const tipMesh = model.getObjectByName("tail-tip-mesh");
    assert.ok(tip?.isBone, character.nome);
    assert.ok(tipMesh?.isMesh && tipMesh.parent === tip, character.nome);
    model.userData.updateAnimation(1.7, true);
    assert.notEqual(tip.rotation.x, 0, character.nome);
    const materials = new Set();
    model.traverse((node) => {
      node.geometry?.dispose();
      if (node.material) for (const material of (Array.isArray(node.material) ? node.material : [node.material])) materials.add(material);
    });
    materials.forEach((material) => material.dispose());
  }
});


test("all twenty signature Sognatori map to their dedicated anatomy", () => {
  const expected = {
    adlimago: "wizard", aragostino: "lobster", nina: "angel", dragociocco: "dragon",
    "ring-ape": "bear", talpitrippa: "mole", "moci-moci": "candy", piocino: "bird",
    gunvallo: "elephant", brama: "gem-demon", lumen: "cat", sanlegno: "flame-tree",
    trix: "sprite", ripple: "fish", deb: "courier-robot", fierononno: "elder-cloud",
    pequeno: "seedling", cenere: "ember", cocconn: "cocoon", flypork: "winged-pig",
  };
  const byId = Object.fromEntries(ROSTER.map((character) => [character.id, getSognatoreRigProfile(character)]));
  assert.equal(Object.keys(expected).length, 20);
  for (const [id, special] of Object.entries(expected)) assert.equal(byId[id]?.special, special, id);
});


test("wild behavior modes drive distinct flight, digging, hopping, spinning and swaying poses", () => {
  for (const behavior of ["fly", "dig", "hop", "spin", "sway"]) {
    const model = createSognatoreRiggedModel(THREE, ROSTER[0]);
    model.userData.updateAnimation(1.7, behavior === "fly", behavior);
    assert.ok(model.userData.updateAnimation);
    assert.ok(Number.isFinite(model.rotation.y));
    model.traverse((node) => {
      if (node.isBone) {
        assert.ok(Number.isFinite(node.rotation.x));
        assert.ok(Number.isFinite(node.rotation.y));
        assert.ok(Number.isFinite(node.rotation.z));
      }
      node.geometry?.dispose();
      if (node.material) for (const material of (Array.isArray(node.material) ? node.material : [node.material])) material.dispose();
    });
  }
});

test("the wild scene forwards each autonomous behavior to its articulated rig", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /updateAnimation\?\.\(seconds,moving,behavior\)/);
});

test("signature appendages receive the shared shade material used by their sculpted details", () => {
  const source = readFileSync(new URL("../src/lib/adventureSognatoreRig.js", import.meta.url), "utf8");
  assert.match(source, /function addAppendages\(THREE,head,profile,main,accent,shade\)/);
  assert.match(source, /addAppendages\(THREE,head,p,main,accent,shade\)/);
  const mole = createSognatoreRiggedModel(THREE, ROSTER.find((character) => character.id === "talpitrippa"));
  const muzzle = mole.getObjectByName("mole-muzzle");
  assert.ok(muzzle?.material?.color, "Talpitrippa muzzle uses a valid shaded material");
  assert.ok(muzzle.material.color.r < 0.8, "muzzle shading is darker than the base body");
  const materials = new Set();
  mole.traverse((node) => {
    node.geometry?.dispose();
    if (node.material) for (const material of (Array.isArray(node.material) ? node.material : [node.material])) materials.add(material);
  });
  materials.forEach((material) => material.dispose());
});

test("overworld keeps the avatar aligned to the actual walkable ground surface", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /const walkableSurfaces=\[ground\]/);
  assert.match(source, /groundRaycaster\.intersectObjects\(walkableSurfaces,false\)/);
  assert.match(source, /avatar\.position\.y=getGroundHeight\(avatar\.position\.x,avatar\.position\.z\)\+jumpHeight\+climbHeight/);
  assert.match(source, /const groundOffset=Number\.isFinite\(model\.userData\?\.groundLift\)\?model\.userData\.groundLift:model\.position\.y;model\.position\.y=groundOffset\+rig\.position\.y/);
  assert.match(source, /rig\.position\.y=Math\.max\(0,Math\.sin\(walk\)\*\.07\)/);
});
