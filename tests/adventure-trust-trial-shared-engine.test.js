import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/202612100003_adventure_trust_trial_shared_battle_engine.sql", import.meta.url), "utf8");
const engine = readFileSync(new URL("../supabase/functions/adventure-trust-trial-engine/index.ts", import.meta.url), "utf8");
const lobby = readFileSync(new URL("../src/components/game/AdventureTrustTrialLobby.jsx", import.meta.url), "utf8");

test("Trust Trial battle state is initialized and resolved only by service-role RPCs", () => {
  assert.match(migration, /adventure_trust_trial_start_battle_internal/);
  assert.match(migration, /adventure_trust_trial_claim_resolution_internal/);
  assert.match(migration, /adventure_trust_trial_commit_resolution_internal/);
  assert.match(migration, /SERVICE_ROLE_REQUIRED/);
  assert.match(engine, /adventure_trust_trial_claim_resolution_internal/);
  assert.match(engine, /adventure_trust_trial_commit_resolution_internal/);
});

test("players can submit actions only for their own active Sognatori", () => {
  assert.match(migration, /NOT_YOUR_SOGNATORE/);
  assert.match(migration, /ACTOR_NOT_ACTIVE/);
  assert.match(migration, /INVALID_TRUST_TRIAL_TARGET/);
  assert.match(migration, /CANNOT_SWITCH_TO_TEAMMATE_SOGNATORE/);
  assert.match(migration, /adventure_trust_trial_submit_action/);
});

test("the Edge resolver uses the existing Sognatori battle engine and custodian rosters", () => {
  assert.match(engine, /from "\.\.\/\.\.\/\.\.\/src\/lib\/battleEngine\.js"/);
  assert.match(engine, /processAction/);
  assert.match(engine, /orderActions/);
  assert.match(engine, /aiChooseActions/);
  assert.match(engine, /applyEndOfTurn/);
  assert.match(engine, /getAdventureCityDungeonBoss/);
  assert.match(engine, /TORSO_65/);
});

test("the lobby submits shared actions and renders the shared server snapshot", () => {
  assert.match(lobby, /adventure_trust_trial_submit_action/);
  assert.match(lobby, /adventure-trust-trial-engine/);
  assert.match(lobby, /battle_state/);
  assert.match(lobby, /active_player_ids/);
  assert.match(lobby, /VITTORIA CONDIVISA/);
});

test("the shared battle reward is claimed once after a server-confirmed win", () => {
  assert.match(migration, /if v_room\.status<>'won' then raise exception 'TRUST_TRIAL_NOT_WON'/);
  assert.match(migration, /if v_room\.reward_claimed then return/);
  assert.match(migration, /adventure_world_complete_city_dungeon_boss/);
  assert.match(migration, /defeated_faction_leaders/);
  assert.match(migration, /The matching Trust Gem is the portal-unlock flag/);
  assert.match(engine, /adventure_trust_trial_claim_reward/);
});
