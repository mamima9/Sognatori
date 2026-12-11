import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const helper = await readFile(new URL("../src/lib/adventureGLBModels.js", import.meta.url), "utf8");
const scene = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const roster = await readFile(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");
const cities = await readFile(new URL("../src/lib/adventureWorldCities.js", import.meta.url), "utf8");

test("Gunvallo uses its dedicated GLB model for the selected avatar, wild encounter and multiplayer avatar", () => {
  assert.match(helper, /gunvallo:\s*"\/models\/gunvallo\.glb"/);
  assert.match(helper, /"moci-moci":\s*"\/models\/moci%20moci\.glb"/);
  assert.match(helper, /piocino:\s*"\/models\/piocino\.glb"/);
  assert.match(roster, /id:\s*"moci-moci"[\s\S]*?nome:\s*"Moci-Moci"/);
  assert.match(roster, /id:\s*"piocino"[\s\S]*?nome:\s*"Piocino"/);
  assert.match(roster, /id:\s*"gunvallo"[\s\S]*?nome:\s*"Gunvallo"/);
  assert.match(scene, /loadAdventureGLBModel\(avatarCharacter\.id/);
  assert.match(scene, /loadAdventureGLBModel\(sognatore\.id/);
  assert.match(scene, /loadAdventureGLBModel\(p\.character_id/);
});

test("all 64 official Sognatori have a valid GLB asset path in Adventure", async () => {
  const ids = [...roster.matchAll(/id:\\s*"([^"]+)"/g)].map((match) => match[1]).slice(0, 64);
  const entries = [...helper.matchAll(/["']?([a-z0-9-]+)["']?\\s*:\\s*"([^"]+\\.glb)"/g)];
  const models = new Map(entries.map((match) => [match[1], match[2]]));
  assert.equal(ids.length, 64, "the official roster must contain 64 Sognatori");
  for (const id of ids) {
    const url = models.get(id);
    assert.ok(url, "missing GLB mapping for " + id);
    const localPath = new URL("../public" + decodeURIComponent(url), import.meta.url);
    await stat(localPath);
  }
  assert.equal(ids.filter((id) => models.has(id)).length, 64);
});

test("every uploaded GLB asset is registered for its official Sognatore in Adventure", () => {
  assert.match(helper, /cancucc:\s*"\/models\/cancucc\.glb"/);
  assert.match(helper, /cervio:\s*"\/models\/cervio\.glb"/);
  assert.match(helper, /gunvallo:\s*"\/models\/gunvallo\.glb"/);
  assert.match(helper, /ripple:\s*"\/models\/ripple\.glb"/);
  assert.match(helper, /rullino:\s*"\/models\/model%20\(5\)\.glb"/);
  assert.match(helper, /trix:\s*"\/models\/model%20\(25\)\.glb"/);
  assert.match(roster, /id:\s*"trix"[\s\S]*?nome:\s*"Trix"/);
  assert.match(helper, /talpitrippa:\s*"\/models\/talpitrippa\.glb"/);
  assert.match(scene, /loadAdventureGLBModel\(sognatore\.id/);
  assert.match(scene, /loadAdventureGLBModel\(avatarCharacter\.id/);
  assert.match(scene, /loadAdventureGLBModel\(p\.character_id/);
});

test("Biglia and Brama are included in Amargenta's wild Sognatori roster", () => {
  assert.match(roster, /\["biglia",\s*"brama"\]\.includes\(sognatore\.id\)/);
  assert.match(cities, /option\.id === "amargenta" \? ROSTER_AMARGENTA/);
});

test("GLB character loading normalizes scale and grounds models on the world floor", () => {
  assert.match(helper, /new THREE\.Box3\(\)\.setFromObject\(asset\)/);
  assert.match(helper, /targetHeight \/ size\.y/);
  assert.match(helper, /const scaledBounds = new THREE\.Box3\(\)\.setFromObject\(asset\)/);
  assert.match(helper, /-scaledBounds\.min\.y \+ 0\.015/);
  assert.match(helper, /node\.castShadow = true/);
});

test("GLB models use a stable ground pivot and provide procedural movement when clips are missing", () => {
  assert.match(helper, /const model = new THREE\.Group\(\);[\s\S]*model\.add\(asset\)/);
  assert.match(helper, /model\.userData\.groundLift = 0/);
  assert.match(helper, /model\.userData\.updateAnimation = \(seconds, moving = false\)/);
  assert.match(helper, /node\.rotation\.x \+= stride \* 0\.48/);
  assert.match(helper, /asset\.position\.y = floorOffset/);
});

test("GLB loading failure retains the existing artwork-based 3D fallback", () => {
  assert.match(scene, /\.catch\(\(\)=>\{if\(!running\|\|!sognatore\.img\)return;/);
  assert.match(scene, /\.catch\(\(\)=>\{if\(!cancelled\)loadArtworkFallback\(\);\}\)/);
});

test("Player GLB ground offset is preserved during idle and walk animation", () => {
  assert.match(helper, /model\.userData\.groundLift = 0/);
  assert.match(scene, /const groundOffset=Number\.isFinite\(model\.userData\?\.groundLift\)\?model\.userData\.groundLift:model\.position\.y;model\.position\.y=groundOffset\+rig\.position\.y/);
});

test("Sognatori #30–#39 load their dedicated GLB models in Adventure", () => {
  const models = {
    eriiro: "eriiro",
    chino: "chino",
    ponte: "ponte",
    roccota: "roccot%C3%A0",
    slurpo: "slurpo",
    riwi: "riwi",
    torosucco: "torosucco",
    crunchypat: "crunchpat",
    talamos: "talamos",
    pingcake: "pingcake",
  };
  for (const [id, file] of Object.entries(models)) {
    assert.match(helper, new RegExp(id + ':\\s*"/models/' + file + '\\.glb"'));
    assert.match(roster, new RegExp('id:\\s*"' + id + '"'));
  }
  assert.match(scene, /loadAdventureGLBModel\(sognatore\.id/);
  assert.match(scene, /loadAdventureGLBModel\(avatarCharacter\.id/);
  assert.match(scene, /loadAdventureGLBModel\(p\.character_id/);
});


test("Sognatori #58–#64 load their dedicated GLB models in Adventure", () => {
  const models = {
    biglia: "biglia", brama: "brama", lumen: "lumen", ponce: "ponce",
    sanlegno: "sanlegno", trix: "model%20\\(25\\)", vudele: "vudele",
  };
  const numbers = { biglia: 58, brama: 59, lumen: 60, ponce: 61, sanlegno: 62, trix: 63, vudele: 64 };
  for (const [id, file] of Object.entries(models)) {
    assert.match(helper, new RegExp(id + ':\\s*"/models/' + file + '\\.glb"'));
    assert.match(roster, new RegExp('id:\\s*"' + id + '"[\\s\\S]*?numero:\\s*' + numbers[id]));
  }
  assert.match(scene, /loadAdventureGLBModel\(sognatore\.id/);
  assert.match(scene, /loadAdventureGLBModel\(avatarCharacter\.id/);
  assert.match(scene, /loadAdventureGLBModel\(p\.character_id/);
});
