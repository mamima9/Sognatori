import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(new URL("../supabase/migrations/202612060001_adventure_world_lumequieto_bosses.sql", import.meta.url), "utf8");
const scene = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
const arena = readFileSync(new URL("../src/components/game/AdventureBattleArena.jsx", import.meta.url), "utf8");

test("all three Lumequieto chapter bosses are real 3D interactions routed into Arcade", () => {
  for (const id of ["forest-guardian", "archive-sentinel", "living-seal"]) {
    assert.ok(scene.includes('dungeonBossId:"' + id + '"'));
  }
  assert.match(scene, /,"dungeon-boss",\{dungeonBossId:/);
  assert.match(scene, /dungeonBossId:nearby\.dungeonBossId/);
  assert.match(route, /event\.type==="dungeon-boss"/);
  assert.match(route, /onDungeonBossDefeated=\{handleDungeonBossDefeated\}/);
  assert.match(campaign, /outcome === "win" && encounter\?\.dungeonBossId/);
  assert.match(campaign, /onDungeonBossDefeated\?\.\(encounter\.dungeonBossId\)/);
});

test("dungeon boss victories are session-member-only, stage-bound and idempotent", () => {
  assert.match(migration, /adventure_world_complete_lumequieto_boss/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /SESSION_NOT_ACTIVE/);
  assert.match(migration, /AVVENTURA_CITY_MISMATCH/);
  assert.match(migration, /for update/);
  assert.match(migration, /already_defeated/);
  assert.match(migration, /unique|idempotent/i);
  assert.match(migration, /forest-guardian.*v_stage<>1/);
  assert.match(migration, /archive-sentinel.*v_stage<>2/);
  assert.match(migration, /living-seal.*v_stage<>3/);
});

test("chapter gates require the previous chapter guardian to be defeated", () => {
  assert.match(migration, /v_bosses \? 'forest-guardian'/);
  assert.match(migration, /v_bosses \? 'archive-sentinel'/);
  assert.match(migration, /LUMEQUIETO_FOREST_REQUIREMENTS_NOT_MET/);
  assert.match(migration, /LUMEQUIETO_ARCHIVE_REQUIREMENTS_NOT_MET/);
});

test("authored Lumequieto rewards persist in shared progression without touching cards or profiles", () => {
  for (const reward of ["Pozione del Bosco", "Frammento delle Rune", "Reliquia di Lumequieto"]) assert.ok(migration.includes(reward));
  assert.match(migration, /lumequieto_coins/);
  assert.match(migration, /lumequieto_xp/);
  assert.match(migration, /lumequieto_items/);
  assert.match(migration, /lumequieto_party_heal/);
  assert.doesNotMatch(migration, /delete from|truncate|drop table|update public\.(profiles|sognatore_cards|sognatore_card_instances)/i);
});

test("the Living Seal enters its second phase when the enemy team reaches half HP", () => {
  assert.match(campaign, /dungeonBossId=\{encounter\.dungeonBossId \|\| null\}/);
  assert.match(arena, /dungeonBossId==="living-seal"/);
  assert.match(arena, /remainingBossHp<=totalBossHp\*\.5/);
  assert.match(arena, /setLivingSealPhase\(2\)/);
  assert.match(arena, /ATT e VEL della squadra/);
});

test("typed session client exposes only the three known Lumequieto boss IDs", () => {
  assert.match(session, /completeLumequietoBoss\(sessionId, bossId\)/);
  assert.match(session, /"forest-guardian", "archive-sentinel", "living-seal"/);
  assert.match(session, /adventure_world_complete_lumequieto_boss/);
});
