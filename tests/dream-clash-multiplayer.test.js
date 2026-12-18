import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/202612170002_dream_clash_multiplayer.sql", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/pages/DreamClash.jsx", import.meta.url), "utf8");
const engine = readFileSync(new URL("../supabase/functions/dream-clash-engine/index.ts", import.meta.url), "utf8");

test("Dream Clash migration has balanced PostgreSQL function delimiters", () => {
  assert.equal((migration.match(/as \$\$/g) || []).length, (migration.match(/\$\$;/g) || []).length);
});

test("Dream Clash is isolated from Adventure Trust Trial", () => {
  assert.match(migration, /create table if not exists public\.dream_clash_rooms/);
  assert.match(migration, /create table if not exists public\.dream_clash_players/);
  assert.doesNotMatch(migration, /adventure_trust_trial/);
  assert.doesNotMatch(engine, /adventure_trust_trial|adventure_world_/);
});

test("Dream Clash supports all requested team formats and matchmaking", () => {
  for (const mode of ["1vcpu", "2vcpu", "2v1", "2v2"]) assert.ok(migration.includes(mode));
  assert.match(page, /GIOCA DA SOLO/);
  const publicMatchFn = migration.slice(migration.indexOf("create or replace function public.dream_clash_find_public_match"), migration.indexOf("create or replace function public.dream_clash_submit_team"));
  assert.ok(publicMatchFn.includes("p_mode not in ('2vcpu','2v1','2v2')"));
  assert.doesNotMatch(publicMatchFn, /1vcpu/);
  assert.match(migration, /dream_clash_find_public_match/);
  assert.match(migration, /dream_clash_create_room/);
  assert.match(migration, /dream_clash_join_room/);
  assert.match(migration, /room_code text unique/);
});

test("Dream Clash enforces team ownership, starter selection and server-side actions", () => {
  assert.match(migration, /dream_clash_submit_team/);
  assert.match(migration, /dream_clash_submit_active/);
  assert.match(migration, /dream_clash_submit_action/);
  assert.match(migration, /NOT_YOUR_SOGNATORE/);
  assert.match(migration, /dream_clash_claim_resolution/);
  assert.match(migration, /dream_clash_commit_resolution/);
});

test("Dream Clash engine resolves both human sides and keeps CPU mode separate", () => {
  assert.match(engine, /enemy_is_cpu/);
  assert.match(engine, /enemy_actions/);
  assert.match(engine, /aiChooseActions/);
  assert.match(engine, /dream_clash_claim_resolution/);
  assert.match(engine, /dream_clash_commit_resolution/);
  assert.match(engine, /mode === "replace"/);
  assert.match(engine, /action.targetId \|\| originalBench/);
});

test("Dream Clash UI exposes public/private matchmaking and team battle controls", () => {
  assert.match(page, /TROVA PARTITA PUBBLICA/);
  assert.match(page, /CREA STANZA PRIVATA/);
  assert.match(page, /ENTRA/);
  assert.match(page, /CONFERMA SQUADRA/);
  assert.match(page, /CONFERMA TITOLARI/);
  assert.match(page, /ATTACCA/);
  assert.match(page, /PROTEGGI/);
  assert.match(page, /CAMBIA/);
  assert.match(page, /canResolveTurn/);
  assert.match(page, /displayHp/);
});


test("Dream Clash sky changes from golden sun to red sunset and crescent moon with stars", () => {
  const arena = readFileSync(new URL("../src/components/game/DreamClashArena.jsx", import.meta.url), "utf8");
  assert.match(arena, /sunMesh\.material\.color\.copy\(sunTint\)/);
  assert.match(arena, /#ffd52f/);
  assert.match(arena, /#f04432/);
  assert.match(arena, /starMaterial\.opacity=THREE\.MathUtils\.clamp\(night/);
  assert.match(arena, /moonShadow\.material\.color\.copy\(skyColor\)/);
});

test("Dream Clash Fight button pulses after each turn until clicked", () => {
  assert.match(page, /openedMovesTurn/);
  assert.match(page, /animate-pulse ring-4 ring-amber-300/);
  assert.match(page, /setOpenedMovesTurn\(Number\(battle\.turn\)\|\|1\)/);
  assert.doesNotMatch(page, /setTimeout\(\(\)=>setShowMoves\(true\),1700\)/);
});
