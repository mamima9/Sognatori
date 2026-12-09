import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/202612100001_adventure_trust_trial_multiplayer_lobby.sql", import.meta.url),
  "utf8",
);

test("Trust Trial multiplayer lobby is server-authoritative and member-scoped", () => {
  assert.match(migration, /create table if not exists public\.adventure_trust_trial_rooms/);
  assert.match(migration, /create table if not exists public\.adventure_trust_trial_players/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /for update/);
  assert.match(migration, /revoke all on public\.adventure_trust_trial_rooms from anon, authenticated/);
});

test("Trust Trial supports the five-player vote and fair exclusion rotation", () => {
  assert.match(migration, /when v_member_count = 5 then 'voting'/);
  assert.match(migration, /adventure_trust_trial_vote/);
  assert.match(migration, /Majority wins/);
  assert.match(migration, /excluded_rotation=excluded_rotation\+1/);
  assert.match(migration, /PLAYER_NOT_SELECTED_FOR_THIS_TRIAL/);
});

test("Trust Trial team composition is enforced on the server", () => {
  assert.match(migration, /when 1 then 4 when 2 then 2 when 3 then 1 when 4 then 1/);
  assert.match(migration, /THREE_PLAYER_TEAM_MUST_BE_2_PLUS_1_PLUS_1/);
  assert.match(migration, /TRUST_TRIAL_REQUIRES_EXACTLY_FOUR_SOGNATORI/);
  assert.match(migration, /status='battle_ready'/);
});

test("Trust Trial reward is not granted by lobby or selection RPCs", () => {
  assert.match(migration, /reward_claimed boolean not null default false/);
  assert.doesNotMatch(migration, /adventure_world_complete_city_dungeon_boss\(/);
});
