import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const bossData=readFileSync(new URL("../src/lib/adventureCityDungeonBosses.js",import.meta.url),"utf8");
const scene=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");
const session=readFileSync(new URL("../src/lib/adventureWorldSession.js",import.meta.url),"utf8");
const migration=readFileSync(new URL("../supabase/migrations/202612060004_adventure_world_city_dungeon_bosses.sql",import.meta.url),"utf8");
const campaign=readFileSync(new URL("../src/components/game/AdventureCampaign.jsx",import.meta.url),"utf8");

const ids=["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato","arabnite","amargenta"];
const bossLines=bossData.split("\n");
test("thirteen non-Lumequieto cities have one authored dungeon boss and reward",()=>{
  for(const id of ids){
    assert.match(bossData,new RegExp(id+": Object\\.freeze"));
    const entry=bossLines.find(line=>line.trim().startsWith(id+":"));
    assert.ok(entry, "missing authored boss for "+id);
    assert.match(entry, /id:"[^"]+-warden"/);
  }
  assert.equal((bossData.match(/reward:\{coins:/g)||[]).length,13);
});
test("each city spawns an interactable dungeon warden routed to a cooperative battle",()=>{
  assert.match(scene,/getAdventureCityDungeonBoss\(activeCity\.id\)/);
  assert.match(scene,/"dungeon-boss",\{dungeonBossId:/);
  assert.match(route,/event\.type==="dungeon-boss"&&event\.cityId===activeCityId/);
  assert.match(route,/kind:"dungeon",dungeonBossId:event\.dungeonBossId/);
  assert.match(campaign,/outcome === "win" && encounter\?\.dungeonBossId/);
});
test("warden rewards are validated by city, active membership and persisted idempotently",()=>{
  for(const token of ["auth.uid()","NOT_A_SESSION_MEMBER","SESSION_NOT_ACTIVE","AVVENTURA_CITY_MISMATCH","already_defeated","for update","city_dungeon_bosses","city_dungeon_rewards"])assert.ok(migration.includes(token));
  assert.match(session,/completeCityDungeonBoss\(sessionId, cityId, bossId\)/);
  assert.match(migration,/revoke all on function public\.adventure_world_complete_city_dungeon_boss/);
  assert.doesNotMatch(migration,/delete from|truncate|drop table|update public\.(profiles|sognatore_cards|sognatore_card_instances)/i);
});

test("dungeon boss encounters challenge only the district custodian",()=>{
  assert.match(route,/const guardian=factionRoster\.find\(character=>character\.nome/);
  assert.match(route,/const team=guardian\?\[\{\.\.\.guardian/);
  assert.match(campaign,/const expectedCityTeamSize = encounter\?\.dungeonBossId \? 1 : 4/);
  assert.match(campaign,/encounter\.dungeonBossId \? "IL SOGNATORE CUSTODE" : "I QUATTRO SOGNATORI DELLA FAZIONE"/);
});
