import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/202612060006_adventure_world_infame_mode.sql", import.meta.url),
  "utf8",
);
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const panel = readFileSync(new URL("../src/components/game/InfameRolePanel.jsx", import.meta.url), "utf8");
const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");
const client = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");

test("Infame role is private and cannot be read directly by authenticated clients", () => {
  assert.match(migration, /create table if not exists public\.adventure_world_infame_roles/);
  assert.match(migration, /create unique index if not exists adventure_world_infame_one_traitor_per_session/);
  assert.doesNotMatch(migration, /references public\.adventure_world_players/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on table public\.adventure_world_infame_roles from public, anon, authenticated/);
  assert.match(migration, /adventure_world_get_infame_role/);
  assert.match(migration, /where session_id = p_session_id and user_id = v_user/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
});

test("Infame assignment is server-side, has a 50 percent roll and requires at least three players", () => {
  assert.match(migration, /coalesce\(v_session\.world_state->>'difficulty', 'normale'\) = 'infame'/);
  assert.match(migration, /if v_count < 3 then[\s\S]*INFAME_REQUIRES_THREE_PLAYERS/);
  assert.match(migration, /v_traitor_assigned := random\(\) < 0\.5/);
  assert.match(migration, /infame_traitor_assigned/);
  assert.match(migration, /order by random\(\)[\s\S]*limit 1/);
  assert.match(route, /if \(selectedDifficulty === "infame" && maxPlayers < 3\)/);
  assert.match(route, /if \(nextMode === "infame"\) setMaxPlayers/);
  assert.match(route, /Il sorteggio è riuscito/);
  assert.match(route, /Il sorteggio è fallito/);
});

test("the Infame can sabotage an accepted quest only once in each city and has a three-city plan", () => {
  assert.match(migration, /INFAME_ROLE_REQUIRED/);
  assert.match(migration, /INFAME_CITY_ALREADY_SABOTAGED/);
  assert.match(migration, /INFAME_NO_ACTIVE_QUEST/);
  assert.match(migration, /v_progress - 1/);
  assert.match(migration, /respawned_node_id/);
  assert.match(migration, /v_nodes := v_nodes - v_node_id/);
  assert.match(migration, /INFAME_NO_RESOURCE_TO_SABOTAGE/);
  assert.match(migration, /v_plan_progress := cardinality\(v_role\.sabotaged_city_ids\) \+ 1/);
  assert.match(migration, /v_plan_progress >= 3/);
  assert.match(panel, /RUOLO SEGRETO · SOLO TU/);
  assert.match(panel, /role\?\.is_infame/);
  assert.match(panel, /adventure_world_infame_sabotage/);
});

test("the session client exposes only validated role and sabotage RPC wrappers", () => {
  assert.match(client, /recordFactionLeaderDefeat\(sessionId, leaderId\)/);
  assert.match(client, /adventure_world_record_leader_defeat/);
  assert.match(client, /getInfameRole\(sessionId\)/);
  assert.match(client, /adventure_world_get_infame_role/);
  assert.match(client, /sabotageInfameQuest\(sessionId, cityId\)/);
  assert.match(client, /adventure_world_infame_sabotage/);
});

test("Infame migration is additive and every security-definer function has a closed SQL body", () => {
  const functions = migration.match(/create or replace function public\.adventure_world_/g) || [];
  const bodies = migration.match(/as \$\$/g) || [];
  assert.equal(functions.length, 4);
  assert.equal(bodies.length, 4);
  assert.doesNotMatch(migration, /^\s*(drop\s+table|truncate\s+table|delete\s+from)\b/gim);
  assert.match(migration, /security definer[\s\S]*set search_path = public, pg_temp/);
  assert.match(migration, /notify pgrst, 'reload schema'/i);
  assert.match(migration, /defeated_faction_leaders/);
  assert.match(migration, /INFAME_CAMPAIGN_ALREADY_WON/);
  assert.match(migration, /jsonb_array_length\(v_defeated\) >= 11/);
  assert.match(migration, /adventurers_won/);
  assert.match(migration, /infame_won/);
  assert.match(migration, /infame_outcome/);
  assert.match(route, /MODALITÀ INFAME · ESITO FINALE/);
  assert.match(route, /sharedDefeatedLeaderIds/);
  assert.match(campaign, /sharedDefeatedLeaderIds/);
  assert.match(campaign, /factionGemByLeader/);
  assert.ok(campaign.indexOf('const [phase, setPhase]') < campaign.indexOf('const completedCount = new Set'));
  assert.match(panel, /VITTORIA INFAME/);
  assert.match(panel, /adventurersWon/);
  assert.match(panel, /202612060006_adventure_world_infame_mode\.sql/);
  assert.match(panel, /defeatedBosses\.length >= 11/);
});
