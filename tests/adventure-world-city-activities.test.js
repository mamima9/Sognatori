import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_IDS } from "../src/lib/adventureWorldCities.js";
import { ADVENTURE_CITY_ACTIVITIES, getAdventureCityActivity } from "../src/lib/adventureCityActivities.js";

const migration = readFileSync(new URL("../supabase/migrations/202612060002_adventure_world_city_activities.sql", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const scene = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const panel = readFileSync(new URL("../src/components/game/AdventureWorldSystems.jsx", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");

test("all thirteen cities have one authored activity with three choices and a valid answer", () => {
  assert.deepEqual(Object.keys(ADVENTURE_CITY_ACTIVITIES).sort(), [...ADVENTURE_WORLD_CITY_IDS].sort());
  assert.equal(Object.keys(ADVENTURE_CITY_ACTIVITIES).length, 13);
  assert.ok(!("lumequieto" in ADVENTURE_CITY_ACTIVITIES));
  for (const cityId of ADVENTURE_WORLD_CITY_IDS) {
    const activity = getAdventureCityActivity(cityId);
    assert.ok(activity?.id && activity.title && activity.prompt, cityId);
    assert.equal(activity.choices.length, 3, cityId);
    assert.ok(Number.isInteger(activity.answer) && activity.answer >= 0 && activity.answer <= 2, cityId);
  }
  assert.equal(new Set(Object.values(ADVENTURE_CITY_ACTIVITIES).map((activity) => activity.prompt)).size, 13);
});

test("special landmarks open the activity UI and the answer is sent through the session client", () => {
  assert.match(scene, /type:"city-special",id:item\.id,name:item\.name,dialogue:item\.dialogue,cityId:activeCity\.id/);
  assert.match(route, /event\.type==="city-special"/);
  assert.match(route, /getAdventureCityActivity\(event\.cityId\)/);
  assert.match(route, /<AdventureWorldSystems activity=\{cityActivityDialog\}/);
  assert.match(route, /claimCityActivity\(sessionId,cityActivityDialog\.cityId,answerIndex\)/);
  assert.match(panel, /activity\.choices\.map/);
});

test("the server validates membership, current city and answer, then grants one mark per city", () => {
  assert.match(migration, /adventure_world_claim_city_activity/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /SESSION_NOT_ACTIVE/);
  assert.match(migration, /AVVENTURA_CITY_MISMATCH/);
  assert.match(migration, /p_answer_index<>v_expected/);
  assert.match(migration, /city_activity_claims/);
  assert.match(migration, /city_activity_marks/);
  assert.match(migration, /already_claimed/);
  assert.doesNotMatch(migration, /delete from|truncate|drop table|update public\.(profiles|sognatore_cards)/i);
});

test("the typed client validates city and answer range before calling the activity RPC", () => {
  assert.match(session, /claimCityActivity\(sessionId, cityId, answerIndex\)/);
  assert.match(session, /answerIndex < 0 \|\| answerIndex > 2/);
  assert.match(session, /adventure_world_claim_city_activity/);
});
