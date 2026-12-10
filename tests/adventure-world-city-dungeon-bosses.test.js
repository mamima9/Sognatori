import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const bossData=readFileSync(new URL("../src/lib/adventureCityDungeonBosses.js",import.meta.url),"utf8");
const scene=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");
const session=readFileSync(new URL("../src/lib/adventureWorldSession.js",import.meta.url),"utf8");
const migration=readFileSync(new URL("../supabase/migrations/202612060004_adventure_world_city_dungeon_bosses.sql",import.meta.url),"utf8");

const ids=["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato","amargenta"];
const bossLines=bossData.split("\n");
test("twelve faction districts have one authored dungeon boss and reward; Arabnite has none",()=>{
  for(const id of ids){
    assert.ok(bossData.includes(id + ": Object.freeze"));
    const entry=bossLines.find(line=>line.trim().startsWith(id+":"));
    assert.ok(entry, "missing authored boss for "+id);
    assert.match(entry, /id:"[^"]+-warden"/);
  }
  assert.equal((bossData.match(/reward:\{coins:/g)||[]).length,12);
  assert.doesNotMatch(bossData, /arabnite:\s*Object\.freeze/);
});
test("each city spawns an interactable dungeon warden routed to the multiplayer trust-trial lobby",()=>{
  assert.ok(scene.includes("getAdventureCityDungeonBoss(activeCity.id)"));
  assert.ok(scene.includes('"dungeon-boss",{dungeonBossId:'));
  assert.ok(route.includes('event.type==="dungeon-boss"&&event.cityId===activeCityId'));
  assert.ok(route.includes("setTrustTrialEvent({...event"));
  assert.ok(route.includes("AdventureTrustTrialLobby"));
});
test("warden rewards are validated by city, active membership and persisted idempotently",()=>{
  for(const token of ["auth.uid()","NOT_A_SESSION_MEMBER","SESSION_NOT_ACTIVE","AVVENTURA_CITY_MISMATCH","already_defeated","for update","city_dungeon_bosses","city_dungeon_rewards"])assert.ok(migration.includes(token));
  assert.ok(session.includes("completeCityDungeonBoss(sessionId, cityId, bossId)"));
  assert.ok(migration.includes("revoke all on function public.adventure_world_complete_city_dungeon_boss"));
  assert.doesNotMatch(migration,/delete from|truncate|drop table|update public\.(profiles|sognatore_cards|sognatore_card_instances)/i);
});
