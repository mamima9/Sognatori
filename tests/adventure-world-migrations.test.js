import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const migrationDirectory = new URL("../supabase/migrations/", import.meta.url);
const migrationFiles = readdirSync(migrationDirectory).filter((file) => file.endsWith(".sql"));

test("every Supabase migration has a unique timestamp version", () => {
  const versions = migrationFiles.map((file) => file.match(/^(\d{12}|\d{14})_/)?.[1] || "");
  assert.ok(versions.every(Boolean), "every SQL migration must start with a 12- or 14-digit version");
  assert.equal(new Set(versions).size, versions.length, "duplicate Supabase migration version detected");
});

test("the reconciliation migration restores progression RPCs and reapplies final Lumequieto gates", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612050001_reconcile_adventure_world_progression.sql", import.meta.url),
    "utf8",
  );
  for (const signature of [
    "public.adventure_world_apply_progression(",
    "public.adventure_world_discover_hidden_vein(",
    "public.adventure_world_choose_hidden_vein(",
    "public.adventure_world_record_lumequieto_event(",
    "public.adventure_world_advance_lumequieto_stage(",
  ]) assert.ok(migration.includes("create or replace function " + signature), "missing " + signature);

  const firstStageDefinition = migration.indexOf("create or replace function public.adventure_world_advance_lumequieto_stage(");
  const lastStageDefinition = migration.lastIndexOf("create or replace function public.adventure_world_advance_lumequieto_stage(");
  assert.ok(firstStageDefinition >= 0);
  assert.ok(lastStageDefinition > firstStageDefinition, "the final server-authoritative gate definition must be applied last");
  assert.match(migration.slice(lastStageDefinition), /v_required_clue/);
  assert.match(migration, /notify pgrst, 'reload schema'/i);
});

test("the reconciliation migration is additive and does not directly delete persisted data", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612050001_reconcile_adventure_world_progression.sql", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(migration, /^\s*(drop\s+table|truncate\s+table|delete\s+from)\b/gim);
  assert.match(migration, /create or replace function/);
  assert.match(migration, /grant execute on function/);
});

test("the free district travel migration removes Trust Gem gates while preserving shared-session security", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612080003_adventure_world_free_district_travel.sql", import.meta.url),
    "utf8",
  );
  for (const district of ["demone","natura","nuvola","robot","umano","luce","dolce","marino","orso","mago","salato","arabnite","amargenta"]) {
    assert.ok(migration.includes("'" + district + "'"), "migration must allow " + district);
  }
  assert.doesNotMatch(migration, /DISTRICT_LOCKED_BY_TRUST_GEM|defeated_faction_leaders|v_unlocked_count/i);
  assert.match(migration, /v_host is distinct from v_user/i);
  assert.match(migration, /v_status is distinct from 'playing'/i);
  assert.match(migration, /p_city_id in \('arabnite', 'amargenta'\)/i);
  assert.match(migration, /update public\.adventure_world_players[\s\S]*where session_id = p_session_id/i);
  assert.match(migration, /grant execute on function public\.adventure_world_set_city\(uuid, text\) to authenticated/i);
});
