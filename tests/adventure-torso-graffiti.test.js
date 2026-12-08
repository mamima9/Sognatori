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
