import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_IDS } from "../src/lib/adventureWorldCities.js";

const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const progressionMigration = readFileSync(new URL("../supabase/migrations/202612080001_adventure_torso_graffiti.sql", import.meta.url), "utf8");

test("all thirteen districts are included in the live adventure catalog", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 13);
  assert.equal(ADVENTURE_WORLD_CITY_IDS.includes("lumequieto"), false);
});

test("dungeon, mission, treasure and hidden-vein interactions are routed to server RPCs", () => {
  for (const type of ["dungeon-boss", "resident-quest", "resident-resource", "treasure", "hidden-vein"]) {
    assert.ok(world.includes('type:"' + type + '"') || route.includes('event.type==="' + type + '"'), type);
  }
  assert.match(route, /completeCityDungeonBoss\(sessionId,activeCityId,bossId\)/);
  assert.match(route, /updateProgression\(sessionId/);
  assert.match(route, /claimCityTreasure\(sessionId/);
  assert.match(route, /discoverHiddenVein\(sessionId/);
});

test("the HUD exposes shared faction trust progress", () => {
  assert.match(route, /FIDUCIA FAZIONI/);
  assert.match(route, /sharedDefeatedLeaderIds\.length}\/11/);
});

test("the HUD exposes found and missing graffiti by district", () => {
  assert.match(route, /VEDI I 13 DISTRETTI/);
  assert.match(route, /torsoGraffitiProgress\.districtsFound\.includes\(district\.id\)/);
});

test("faction trial and portal progression are shared through the realtime session", () => {
  assert.match(session, /adventure_world_record_leader_defeat/);
  assert.match(progressionMigration, /create or replace function public\.adventure_world_record_leader_defeat/);
  assert.match(progressionMigration, /defeated_faction_leaders/);
  assert.match(session, /table: "adventure_world_sessions"/);
  assert.match(session, /table: "adventure_world_players"/);
  assert.match(route, /event.type==="district-portal"/);
  assert.match(route, /worldSession.recordFactionLeaderDefeat\(sessionId, leaderId\)/);
  assert.match(world, /defeatedFactionLeaders.includes\(activeCity.id\)/);
});
