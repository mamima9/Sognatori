import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(new URL("../supabase/migrations/202612040003_adventure_world_lumequieto_authored_gates.sql", import.meta.url), "utf8");

test("Lumequieto forest and archive chapter gates are server-authoritative", () => {
  assert.match(migration, /adventure_world_advance_lumequieto_stage/);
  assert.match(migration, /LUMEQUIETO_FOREST_REQUIREMENTS_NOT_MET/);
  assert.match(migration, /LUMEQUIETO_ARCHIVE_REQUIREMENTS_NOT_MET/);
  assert.match(migration, /v_required_clue:='cartographer'/);
  assert.match(migration, /v_required_clue:='archivist'/);
  assert.match(migration, /jsonb_array_length\(v_explored\)=0/);
  assert.match(migration, /not \(v_clues \? v_required_clue\)/);
});

test("the stricter chapter gate preserves session authorization and additive scope", () => {
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /SESSION_NOT_ACTIVE/);
  assert.match(migration, /AVVENTURA_CITY_MISMATCH/);
  assert.match(migration, /for update/);
  assert.match(migration, /grant execute on function public\.adventure_world_advance_lumequieto_stage[^;]+to authenticated/i);
  assert.doesNotMatch(migration, /delete from|truncate|drop table|update public\.(profiles|sognatori_cards)/i);
});
