import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(new URL("../supabase/migrations/202612060005_adventure_world_difficulty_at_creation.sql", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");

test("difficulty is validated and persisted when the host creates the world", () => {
  assert.match(migration, /p_difficulty text/);
  assert.match(migration, /p_difficulty not in \('normale','infame'\)/);
  assert.match(migration, /'difficulty', p_difficulty/);
  assert.match(migration, /adventure_world_create_session\(text,text,integer,text\)/);
  assert.match(migration, /drop function if exists public\.adventure_world_set_difficulty/);
  assert.doesNotMatch(migration, /update public\.adventure_world_sessions[\s\S]*difficulty_updated_at/);
});

test("difficulty selector exists only in the pre-adventure creation screen", () => {
  assert.match(route, /selectedDifficulty, setSelectedDifficulty/);
  assert.match(route, /difficulty: selectedDifficulty/);
  assert.match(route, /id="adventure-difficulty"/);
  assert.match(route, /La difficoltà viene fissata quando crei il mondo/);
  assert.doesNotMatch(route, /changeDifficulty/);
  assert.doesNotMatch(route, /aria-label="Difficoltà per tutto il gruppo"/);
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

test("session client sends difficulty at creation and exposes no live difficulty setter", () => {
  assert.match(session, /difficulty = "normale"/);
  assert.match(session, /difficulty !== "normale" && difficulty !== "infame"/);
  assert.match(session, /p_difficulty: request\.difficulty/);
  assert.doesNotMatch(session, /setDifficulty\(sessionId/);
});
