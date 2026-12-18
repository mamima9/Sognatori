import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/202612100009_adventure_trust_trial_party_of_five_4v4.sql", import.meta.url), "utf8");
const replacementMigration = readFileSync(new URL("../supabase/migrations/202612120003_trust_trial_manual_ko_replacement.sql", import.meta.url), "utf8");
const engine = readFileSync(new URL("../supabase/functions/adventure-trust-trial-engine/index.ts", import.meta.url), "utf8");
const lobby = readFileSync(new URL("../src/components/game/AdventureTrustTrialLobby.jsx", import.meta.url), "utf8");
const arena = readFileSync(new URL("../src/components/game/TrustTrialBraciombraArena.jsx", import.meta.url), "utf8");

test("Trust Trial supports teams of up to five and waits for every player to speak to the boss", () => {
  assert.match(migration, /'waiting_for_players'/);
  assert.match(migration, /interacted_at/);
  assert.match(migration, /v_interacted=v_member_count/);
  assert.match(migration, /when v_member_count = 5 then 'voting'/);
});

test("five-player voting excludes one player and repeats on a tied result", () => {
  assert.match(migration, /create or replace function public\.adventure_trust_trial_vote/);
  assert.match(migration, /v_top_candidates>1/);
  assert.match(migration, /set vote_exclude_user_id=null/);
  assert.match(migration, /last_vote_tie=true/);
  assert.match(lobby, /PARITÀ 2–2–1/);
  assert.match(lobby, /CONFERMA IL VOTO/);
});

test("player selection follows the four-Sognatore distribution for parties of two, three and four", () => {
  assert.match(migration, /when 1 then 4 when 2 then 2 when 3 then 1 when 4 then 1/);
  assert.match(migration, /THREE_PLAYER_TEAM_MUST_BE_2_PLUS_1_PLUS_1/);
  assert.match(migration, /TRUST_TRIAL_REQUIRES_EXACTLY_FOUR_SOGNATORI/);
  assert.match(lobby, /Ogni giocatore sceglie 2 Sognatori/);
  assert.match(lobby, /Un giocatore sceglie 2 Sognatori e gli altri 1 ciascuno/);
  assert.match(lobby, /Ogni giocatore sceglie 1 Sognatore/);
});

test("the shared battle engine keeps four Sognatori in the roster but only two active against two custodians", () => {
  assert.match(engine, /ids\.length !== 4/);
  assert.match(engine, /length: 4/);
  assert.match(migration, /jsonb_array_length\(p_battle_state->'player_team'\) <> 4/);
  assert.match(migration, /jsonb_array_length\(p_battle_state->'enemy_team'\) <> 4/);
  assert.match(engine, /active_sognatore_ids/);
  assert.match(engine, /activePlayerTeam = chosenActiveIds\.map/);
  assert.match(engine, /active_player_ids: chosenActiveIds/);
  assert.match(engine, /activeEnemyTeam = enemyTeam\.slice\(0, 2\)/);
  assert.match(engine, /active_enemy_ids: activeEnemyTeam\.map/);
  assert.match(engine, /activePlayerTeam\.forEach/);
  assert.match(engine, /activeEnemyTeam\.forEach/);
  assert.doesNotMatch(lobby, /BATTAGLIA 2V2/, "the retired battle header stays hidden during Trust Trial");
  assert.match(lobby, /Scegliete insieme i 2 titolari da schierare/);
  assert.match(lobby, /Da solo scegli 4 Sognatori/);
  assert.match(lobby, /const selectionCounts = \(n\) => n===1\?\[4\]/);
  assert.match(lobby, /CONFERMA LA SCELTA CONDIVISA/);
  assert.match(lobby, /active_sognatori_confirmed/);
  assert.doesNotMatch(lobby, /PANCHINA ALLEATI|PANCHINA CUSTODI/, "reserve sidebars stay removed from the arena");
  assert.doesNotMatch(lobby, /<BattlePokemon /, "the arena no longer renders reserve sidebars");
  assert.match(lobby, /<TrustTrialBraciombraArena allies=\{arenaAllies\} enemies=\{arenaEnemies\}/, "the battlefield is rendered by the dedicated Braciombra 3D arena");
  assert.match(arena, /loadAdventureGLBModel\(id/, "the Braciombra arena loads the fighters GLB models only when mounted");
  assert.match(arena, /isAdventureGLBCharacter\(id\)/, "the arena validates each fighter against the adventure GLB registry");
  assert.doesNotMatch(lobby, /useAdventureModel=\{false\}|useAdventureModel=\{!isMobile\}/, "mobile must keep 3D GLB models enabled");
  const world = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  assert.match(world, /\{!trustTrialEvent && <Lumequieto3D/, "overworld renderer must unmount while Trust Trial is open");
  assert.match(lobby, /ALLEATI/);
  assert.match(lobby, /CUSTODI/);
  assert.match(lobby, /gridTemplateColumns:"minmax\(0,1fr\)"/, "the arena uses one column without reserve sidebars");
  assert.match(lobby, /room\?\.active_sognatore_ids\|\|\[\]/);
  assert.match(lobby, /activeAllies=confirmedStarters\.map/);
  assert.match(lobby, /activeEnemies=\(battle\.active_enemy_ids\|\|\[\]\)\.slice\(0,2\)/);
  assert.doesNotMatch(lobby, /PANCHINA ALLEATI|PANCHINA CUSTODI/, "the reserve sidebars remain removed");
  assert.match(lobby, /TITOLARE/);
  assert.match(lobby, /PANCHINARO/);
  assert.match(lobby, /🔎 SOGNATORI/);
  assert.match(lobby, /artwork/);
  assert.match(lobby, /background:"linear-gradient\(145deg,#173b2b,#10251d\)"/);
  assert.match(lobby, /background:"linear-gradient\(145deg,#49211f,#2b1415\)"/);
  assert.doesNotMatch(lobby, /L'OVERWORLD È IN PAUSA/, "the removed overworld pause banner must stay hidden");
});


test("a fainted active Sognatore can be manually replaced while a living reserve remains", () => {
  assert.match(replacementMigration, /v_action_type<>'switch'/);
  assert.match(replacementMigration, /INVALID_TRUST_TRIAL_SWITCH_TARGET/);
  assert.match(replacementMigration, /v_required_ids/);
  assert.match(replacementMigration, /adventure_trust_trial_claim_resolution_internal/);
  assert.match(engine, /refill\(eActive, eBench, pActive\)/);
  assert.doesNotMatch(engine, /refill\(pActive, pBench, eActive\)/, "player reserves must not enter automatically");
  assert.match(lobby, /const inBattle=\["battle","resolving","won","lost"\]\.includes\(room\?\.status\)/);
  assert.match(lobby, /hasLivingPlayerBench=playerBench\.some\(alive\)/);
  assert.match(lobby, /alive\(s\)\|\|hasLivingPlayerBench/);
  assert.match(lobby, /SCEGLI SOSTITUTO/);
  assert.match(lobby, /actorAlive&&/);
});

test("KO replacement is a free intra-turn action and turn damage is revealed event by event", () => {
  assert.match(engine, /mode === "replace"/);
  assert.match(engine, /REPLACEMENT_REQUIRES_FAINTED_ACTIVE_SOGNATORE/);
  assert.match(engine, /state\.active_player_ids = player\.active\.map/);
  assert.match(engine, /last_turn_frames: frames/);
  assert.match(engine, /last_turn_start_hp: turnStartHp/);
  assert.match(lobby, /mode:"replace",roomId,actorId:actor\.id,targetId:target\.id/);
  assert.match(lobby, /if\(!actorAlive\)\{if\(replacementPhaseReady\)replaceFaintedActor\(actor,candidate\);\}/);
  assert.match(lobby, /const effectiveTurnCursor=playedTurnKey===turnEventKey\?turnEventCursor:0/);
  assert.match(lobby, /const currentTurnFrame=turnEventKey\?eventFrames\[effectiveTurnCursor\]:null/);
  assert.match(engine, /last_turn_start_enemy_ids: enemyIdsBeforeSwitch/);
});

test("Trust Trial arena HUD shows Custodian health in the top-right and keeps the arena unobstructed", () => {
  assert.match(arena, /top: "max\(12px, env\(safe-area-inset-top\)\)", left: "50%"/);
  assert.match(arena, /gridTemplateColumns: "repeat\(2,minmax\(0,1fr\)\)"/);
  assert.match(arena, /left: 8, bottom: "max\(12px, env\(safe-area-inset-bottom\)\)", width: "min\(49%,320px\)"/);
  assert.match(arena, /\{hp\}\/\{max\}/);
  assert.doesNotMatch(arena, /\{hp\}\/\{max\} HP/);
  assert.doesNotMatch(arena, /CUSTODI DI BRACIOMBRA/);
  assert.doesNotMatch(arena, /const pillar =/);
  assert.doesNotMatch(arena, /const gate =/);
  assert.ok(arena.includes("model.rotation.y = isAlly ? Math.PI : 0"));
});


test("simultaneous switch choices resolve in order and recycle the outgoing starter when their shared target was taken", () => {
  assert.match(engine, /const originalActive = \[\.\.\.active\]/);
  assert.match(engine, /const originalBench = \[\.\.\.bench\]/);
  assert.match(engine, /const displacedByIncomingId = new Map<string, any>\(\)/);
  assert.match(engine, /const selectedId = byId \? action\.targetId/);
  assert.match(engine, /displacedByIncomingId\.get\(selectedId\)/);
  assert.match(engine, /bench\[benchIndex\] = outgoing/);
  assert.match(engine, /displacedByIncomingId\.set\(incoming\.id, outgoing\)/);
  assert.match(engine, /resolved\.forEach\(\(\{ outgoing, incoming \}\) =>/);
});


test("textual switch events replace the active GLB on the exact event frame", () => {
  assert.ok(lobby.includes("const eventFrames=turnFrames.filter(frame=>Boolean(frame?.text)&&!isTurnBanner(frame.text)&&!isMoveSelectionMessage(frame.text));"));
  assert.ok(lobby.includes('String(frame?.text||"").match(/^(.+?)\\s+lascia il campo\\.\\s*Entra\\s+(.+?)\\.$/i)'));
  assert.ok(lobby.includes("const currentTurnFrame=turnEventKey?eventFrames[effectiveTurnCursor]:null;"));
  assert.ok(lobby.includes("eventFrames.slice(0,effectiveTurnCursor+1).forEach(frame=>{"));
  assert.ok(lobby.includes("const arenaPlayerIds=isPlayingTurnEvents?advanceEventLineup(playerTeam,eventPlayerIds):activeAllies.map(s=>s.id);"));
  assert.ok(lobby.includes("const arenaEnemyIds=isPlayingTurnEvents?advanceEventLineup(enemyTeam,eventEnemyIds):activeEnemies.map(s=>s.id);"));
});

test("KO events separate the zero-HP hit from the defeated fighter leaving the arena", () => {
  assert.match(engine, /const recordActionEvents =/);
  assert.match(engine, /removedIds:\s*\[\]/);
  assert.match(engine, /text: defeatedName \+ " è RIBALTATO!"/);
  assert.match(lobby, /const removedIds=currentTurnFrame\?\.removedIds/);
  assert.match(lobby, /replacementPhaseReady=!isPlayingTurnEvents/);
  assert.match(arena, /fighterStateRef\.current/);
  assert.match(arena, /model\.userData\.koProgress/);
  assert.match(arena, /model\.rotation\.z=/);
});


test("Trust Trial arena shows randomized outer cloud clusters, pedestal protection, a day-night cycle and teleport effects", () => {
  assert.match(arena, /cloudOrbit\.position\.set\(0,7,0\)/);
  assert.match(arena, /#e34b4b.*#287fe8.*#237a45.*#f2d34f/);
  assert.match(arena, /const formationCount=22\+Math\.floor\(Math\.random\(\)\*9\)/);
  assert.match(arena, /const clusterCount=1\+Math\.floor\(Math\.random\(\)\*3\)/);
  assert.match(arena, /const capillarity=2\+Math\.floor\(Math\.random\(\)\*4\)/);
  assert.match(arena, /pedestalShield\.position\.set\(position\[0\], position\[1\] - 1\.66, position\[2\]\)/);
  assert.match(arena, /model\.userData\.pedestalShield = pedestalShield/);
  assert.match(arena, /moonMesh\.material\.opacity/);
  assert.match(arena, /sunMesh\.material\.color\.copy\(sunTint\)/);
  assert.match(arena, /#ffd52f/);
  assert.match(arena, /#f04432/);
  assert.match(arena, /starMaterial\.opacity=THREE\.MathUtils\.clamp\(night/);
  assert.match(arena, /moonShadow\.material\.color\.copy\(skyColor\)/);
  assert.match(arena, /const hour = \(\(7 \+ Math\.max\(1, Number\(timeTurnRef\.current\) \|\| 1\)\) % 24\)/);
  assert.doesNotMatch(arena, /Colonne ioniche semplificate/);
  assert.match(arena, /eventDisplayRef\.current\.isPlayingEvents \? \(eventDisplayRef\.current\.eventText \|\| ""\) : "TURNO "/);
  assert.match(arena, /createTeleportEffect\(incomingModel\.position/);
  assert.match(arena, /createTeleportEffect\(model\.position/);
  assert.match(arena, /koShrink/);
  assert.match(lobby, /turnNumber=\{battle\.turn\|\|1\}/);
  assert.match(lobby, /isPlayingEvents=\{isPlayingTurnEvents\}/);
  assert.match(lobby, /eventText=\{currentTurnFrame\?\.text/);
  assert.match(lobby, /setTurnEventCursor\(index=>index\+1\),1050\)/);
});
