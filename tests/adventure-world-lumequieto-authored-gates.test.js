import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(new URL("../supabase/migrations/202612040003_adventure_world_lumequieto_authored_gates.sql", import.meta.url), "utf8");

test("Lumequieto gates require exploration and clues from the current chapter", () => {
  assert.match(migration, /adventure_world_advance_lumequieto_stage/);
  assert.match(migration, /LUMEQUIETO_PLAZA_REQUIREMENTS_NOT_MET/);
  assert.match(migration, /LUMEQUIETO_FOREST_REQUIREMENTS_NOT_MET/);
  assert.match(migration, /LUMEQUIETO_ARCHIVE_REQUIREMENTS_NOT_MET/);
  assert.match(migration, /v_required_clue:='cartographer'/);
  assert.match(migration, /v_required_clue:='archivist'/);
  assert.match(migration, /v_explored \? 'Bosco' or v_explored \? 'Radura dei Sussurri'/);
  assert.match(migration, /v_explored \? 'Archivio' or v_explored \? 'Sala delle Rune'/);
  assert.doesNotMatch(migration, /p_expected_stage=1 then[\s\S]*?jsonb_array_length\(v_explored\)=0/);
  assert.doesNotMatch(migration, /p_expected_stage=2 then[\s\S]*?jsonb_array_length\(v_explored\)=0/);
});

test("the chapter gate preserves session authorization and additive scope", () => {
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /SESSION_NOT_ACTIVE/);
  assert.match(migration, /AVVENTURA_CITY_MISMATCH/);
  assert.match(migration, /for update/);
  assert.match(migration, /grant execute on function public\.adventure_world_advance_lumequieto_stage[^;]+to authenticated/i);
  assert.doesNotMatch(migration, /delete from|truncate|drop table|update public\.(profiles|sognatori_cards)/i);
});

test("Lumequieto is retired from the playable 3D city catalog while legacy records remain archived", () => {
  const cities = readFileSync(new URL("../src/lib/adventureWorldCities.js", import.meta.url), "utf8");
  const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  const removal = readFileSync(new URL("../supabase/migrations/202612070001_remove_lumequieto_city.sql", import.meta.url), "utf8");
  assert.doesNotMatch(cities, /id: "lumequieto"/);
  assert.doesNotMatch(cities, /"lumequieto",/);
  assert.doesNotMatch(route, /advanceLumequietoStage|recordLumequietoEvent|lumequieto_dungeon/);
  assert.match(route, /stage=\{0\}/);
  assert.match(removal, /'demone','robot','natura','nuvola'/);
  assert.match(removal, /world_state->>'city_id' = 'lumequieto'/);
  assert.doesNotMatch(removal, /'lumequieto','demone'/);
});
