import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/202612100008_adventure_trust_trial_duo_arcade_mode.sql", import.meta.url), "utf8");
const engine = readFileSync(new URL("../supabase/functions/adventure-trust-trial-engine/index.ts", import.meta.url), "utf8");
const lobby = readFileSync(new URL("../src/components/game/AdventureTrustTrialLobby.jsx", import.meta.url), "utf8");

test("Trust Trial waits for both players to interact with the same boss", () => {
  assert.match(migration, /'waiting_for_players'/);
  assert.match(migration, /interacted_at/);
  assert.match(migration, /v_interacted_count=2/);
  assert.match(migration, /set status='team_selection'/);
});

test("each of the two players selects exactly one titular Sognatore", () => {
  assert.match(migration, /TRUST_TRIAL_REQUIRES_ONE_SOGNATORE_PER_PLAYER/);
  assert.match(migration, /cardinality\(p_sognatore_ids\) <> 1/);
  assert.match(lobby, /CONFERMA IL MIO TITOLARE/);
  assert.match(lobby, /selectedId/);
});

test("Trust Trial battle is a two-versus-two Arcade-style field", () => {
  assert.match(engine, /ids\.length !== 2/);
  assert.match(engine, /length: 2/);
  assert.match(migration, /TRUST_TRIAL_REQUIRES_TWO_VERSUS_TWO/);
  assert.match(lobby, /import BattlePokemon from "\.\/BattlePokemon"/);
  assert.match(lobby, /BATTAGLIA 2V2/);
  assert.match(lobby, /L'OVERWORLD È IN PAUSA/);
});
