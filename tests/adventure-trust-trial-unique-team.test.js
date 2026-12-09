import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/202612100002_adventure_trust_trial_unique_team_sognatori.sql", import.meta.url),
  "utf8",
);

test("Trust Trial prevents two active players selecting the same Sognatore", () => {
  assert.match(migration, /create or replace function public\.adventure_trust_trial_guard_unique_sognatori/);
  assert.match(migration, /for update/);
  assert.match(migration, /other_player\.selected_sognatori && new\.selected_sognatori/);
  assert.match(migration, /SOGNATORE_ALREADY_SELECTED_BY_TEAMMATE/);
  assert.match(migration, /create trigger adventure_trust_trial_unique_sognatori/);
});

test("Trust Trial uniqueness guard only considers active teammates", () => {
  assert.match(migration, /other_player\.user_id = any\(coalesce\(v_active, '\{\}'::uuid\[\]\)\)/);
  assert.match(migration, /new\.user_id = any\(coalesce\(v_active, '\{\}'::uuid\[\]\)\)/);
});
