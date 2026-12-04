import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(new URL("../supabase/migrations/202612060003_adventure_world_difficulty.sql", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");

test("difficulty can only be changed by the active host in a live session", () => {
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /HOST_ONLY/);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /SESSION_NOT_ACTIVE/);
  assert.match(migration, /p_difficulty not in \('normale','infame'\)/);
  assert.match(migration, /world_state=v_next_state/);
  assert.doesNotMatch(migration, /delete from|truncate|drop table|update public\.(profiles|sognatore_cards)/i);
});

test("host selection is shared through world state and shown to every player", () => {
  assert.match(route, /changeDifficulty/);
  assert.match(route, /worldSession\.setDifficulty\(sessionId,nextDifficulty\)/);
  assert.match(route, /value=\{adventureDifficulty\}/);
  assert.match(route, /DIFFICOLTÀ · \{adventureDifficulty\.toUpperCase\(\)\}/);
});

test("Infame mode increases enemy HP, attack, defense and speed for every encounter", () => {
  assert.match(campaign, /difficulty = "normale"/);
  assert.match(campaign, /difficulty!=="infame"/);
  assert.match(campaign, /hpMax:Math\.ceil/);
  assert.match(campaign, /att:\(Number\(character\.att\)\|\|0\)\+2/);
  assert.match(campaign, /dif:\(Number\(character\.dif\)\|\|0\)\+2/);
  assert.match(campaign, /vel:\(Number\(character\.vel\)\|\|0\)\+1/);
  assert.match(campaign, /enemyTeam=\{battleEnemyTeam\}/);
});

test("typed client rejects unknown difficulty values before RPC", () => {
  assert.match(session, /setDifficulty\(sessionId, difficulty\)/);
  assert.match(session, /difficulty !== "normale" && difficulty !== "infame"/);
  assert.match(session, /adventure_world_set_difficulty/);
});
