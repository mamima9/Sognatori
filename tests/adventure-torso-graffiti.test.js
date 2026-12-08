import assert from "node:assert/strict";
import test from "node:test";
import { ADVENTURE_TORSO_GRAFFITI_DISTRICTS, normalizeTorsoGraffitiDistrictId, normalizeTorsoGraffitiProgress } from "../src/lib/adventureTorsoGraffiti.js";

test("the graffiti catalog is exactly the thirteen active districts", () => {
  assert.equal(ADVENTURE_TORSO_GRAFFITI_DISTRICTS.length, 13);
  assert.equal(new Set(ADVENTURE_TORSO_GRAFFITI_DISTRICTS).size, 13);
  assert.equal(ADVENTURE_TORSO_GRAFFITI_DISTRICTS.includes("lumequieto"), false);
});

test("progress ignores invalid district ids and duplicate discoveries", () => {
  const progress = normalizeTorsoGraffitiProgress({ districts_found: ["demone", "demone", "lumequieto", "arabnite"] });
  assert.equal(progress.count, 2);
  assert.equal(progress.missingDistricts.length, 11);
  assert.equal(progress.torsoUnlocked, false);
});

test("Torso #65 unlock is derived only from all thirteen distinct districts", () => {
  assert.equal(normalizeTorsoGraffitiProgress({ districts_found: ADVENTURE_TORSO_GRAFFITI_DISTRICTS.slice(0, 12) }).torsoUnlocked, false);
  assert.equal(normalizeTorsoGraffitiProgress({ districts_found: ADVENTURE_TORSO_GRAFFITI_DISTRICTS }).torsoUnlocked, true);
  assert.equal(normalizeTorsoGraffitiDistrictId("amargenta"), "amargenta");
  assert.equal(normalizeTorsoGraffitiDistrictId("lumequieto"), null);
});


test("the original orange artwork and Torso #65 artwork are included as game assets", () => {
  const { existsSync } = await import("node:fs");
  assert.equal(existsSync(new URL("../public/images/torso-graffiti.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../public/images/torso-65.jpg", import.meta.url)), true);
});

test("Torso #65 is added to the Adventure roster only after the permanent unlock", () => {
  const page = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  const data = readFileSync(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");
  const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../supabase/migrations/202612080001_adventure_torso_graffiti.sql", import.meta.url), "utf8");
  assert.match(data, /id: "torso65"[\s\S]*numero: 65[\s\S]*img: "\/images\/torso-65\.jpg"/);
  assert.match(page, /torsoGraffitiProgress\.torsoUnlocked \? \[\.\.\.ROSTER, TORSO_65\] : ROSTER/);
  assert.match(session, /\[\.\.\.ROSTER, TORSO_65\]/);
  assert.match(migration, /if p_character_id = 'torso65' then[\s\S]*adventure_player_unlocks[\s\S]*auth\.uid\(\)/);
});
