import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const scene = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");

test("district portal interaction does not open explanatory dialog text", () => {
  assert.ok(scene.includes('"torso-graffiti","district-portal"].includes(nearby.type)'), "district portals must be excluded from explanatory dialogs");
  assert.match(scene, /type:"district-portal",id:"district-portal-"/);
  assert.doesNotMatch(scene, /Per attraversarlo devi aver ottenuto la Gemma della Fiducia/);
});

test("Bibito account sees all Trust Gems as conquered and can use every district portal", () => {
  assert.match(page, /accountEmails\.includes\("bibitoeuro@gmail\.com"\)/);
  assert.match(page, /const completedDungeonRecords = isPersonalTester[\s\S]*ADVENTURE_WORLD_TRUST_GEM_ORDER\.map\(\(districtId\) => \[districtId, getAdventureCityDungeonBoss\(districtId\)\?\.id\]\)/);
  assert.match(page, /isDistrictUnlockedByTrustGems\(session\?\.world_state, event\.targetCityId, isPersonalTester\)/);
  assert.match(page, /grantAllFactionGems=\{isPersonalTester\}/);
  assert.doesNotMatch(page, /DISTRETTO DA SBLOCCARE/);
});
