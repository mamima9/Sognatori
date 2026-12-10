import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const scene = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const portalGemMigration = readFileSync(new URL("../supabase/migrations/202612090001_adventure_world_unlock_matching_faction_portal_by_trust_gem.sql", import.meta.url), "utf8");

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


test("each earned faction Trust Gem unlocks the next district portal in sequence", () => {
  assert.match(page, /defeatedFactionLeaders\.includes\(requiredGemDistrictId\)/);
  assert.match(page, /ADVENTURE_WORLD_PORTAL_ORDER\.indexOf\(districtId\)/);
  assert.match(portalGemMigration, /v_required_gem_district := v_portal_order\[v_portal_index - 1\]/);
  assert.match(portalGemMigration, /if not \(v_defeated \? v_required_gem_district\) then/);
  assert.doesNotMatch(portalGemMigration, /highestUnlockedIndex|v_unlocked_count/);
  assert.match(portalGemMigration, /p_city_id <> all\(array\['arabnite','demone'\]::text\[\]\)/);
  assert.match(portalGemMigration, /v_portal_order text\[\] := array\[/);
});
