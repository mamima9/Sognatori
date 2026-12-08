import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_TORSO_GRAFFITI_DISTRICTS, normalizeTorsoGraffitiDistrictId, normalizeTorsoGraffitiProgress } from "../src/lib/adventureTorsoGraffiti.js";

const page = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
const data = readFileSync(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/202612080004_adventure_torso_graffiti.sql", import.meta.url), "utf8");

test("the graffiti hunt covers exactly the thirteen active districts, not Lumequieto", () => {
  assert.equal(ADVENTURE_TORSO_GRAFFITI_DISTRICTS.length, 13);
  assert.equal(new Set(ADVENTURE_TORSO_GRAFFITI_DISTRICTS).size, 13);
  assert.equal(normalizeTorsoGraffitiDistrictId("lumequieto"), null);
});

test("progress deduplicates discoveries and unlocks Torso only at 13 of 13", () => {
  const partial = normalizeTorsoGraffitiProgress({ districts_found: ["demone", "demone", "lumequieto", "arabnite"] });
  assert.equal(partial.count, 2);
  assert.equal(partial.torsoUnlocked, false);
  assert.equal(normalizeTorsoGraffitiProgress({ districts_found: ADVENTURE_TORSO_GRAFFITI_DISTRICTS }).torsoUnlocked, true);
});

test("Torso artwork, graffiti symbol and Adventure-only roster entry are present", () => {
  assert.equal(existsSync(new URL("../public/images/torso-graffiti.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../public/images/torso-65.jpg", import.meta.url)), true);
  assert.match(data, /id: "torso65"[\s\S]*numero: 65[\s\S]*img: "\/images\/torso-65\.jpg"/);
  assert.match(page, /torsoGraffitiProgress\.torsoUnlocked \? \[\.\.\.ROSTER, TORSO_65\] : ROSTER/);
});

test("the 3D world places an interactable graffiti in every active district", () => {
  assert.match(world, /function addTorsoGraffiti\(activeCity\)/);
  assert.match(world, /addTorsoGraffiti\(activeCity\)/);
  assert.match(world, /torso-graffiti-/);
  assert.match(page, /collectTorsoGraffiti\(sessionId, event\.cityId\)/);
});

test("Torso graffiti progress is shown in the adventure menu, not in the top-left overworld HUD", () => {
  assert.match(page, /🎨 GRAFFITI DI TORSO · \{torsoGraffitiProgress\.count\}\/13/);
  assert.match(page, /torsoGraffitiProgress\.districtsFound\.includes\(district\.id\)/);
  assert.match(page, /menuContent=\{adventureMenuContent\}/);
  assert.doesNotMatch(page, /adventure-status-meta[\s\S]{0,160}GIOCATORI ONLINE/);
  assert.doesNotMatch(page, /adventure-status-detail[\s\S]{0,160}GRAFFITI DI TORSO/);
});

test("server collection is account-bound, session-bound, district-bound and idempotent", () => {
  for (const token of ["auth.uid()", "SESSION_NOT_ACTIVE", "NOT_A_SESSION_MEMBER", "AVVENTURA_DISTRICT_MISMATCH", "on conflict(user_id,district_id) do nothing", "adventure_player_unlocks", "p_character_id = 'torso65'"]) {
    assert.ok(migration.includes(token), token);
  }
  assert.match(session, /adventure_world_collect_torso_graffiti/);
  assert.match(session, /adventure_player_graffiti/);
  assert.match(page, /onGraffitiChange/);
});
