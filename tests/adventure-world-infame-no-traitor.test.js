import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/202612060007_infame_no_traitor_victory.sql", import.meta.url),
  "utf8",
);

test("Infame campaign resolves to an adventurer victory even when the 50% draw assigned no traitor", () => {
  assert.match(migration, /coalesce\(v_world_state->>'difficulty', 'normale'\) = 'infame'/);
  assert.match(migration, /jsonb_array_length\(v_defeated\) >= 11/);
  assert.match(migration, /to_jsonb\('adventurers_won'::text\)/);
  assert.doesNotMatch(migration, /infame_traitor_assigned'\s*=\s*'true'/);
  assert.match(migration, /'outcome', v_outcome/);
  assert.match(migration, /notify pgrst, 'reload schema'/i);
});
