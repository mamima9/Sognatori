import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { RESIDENT_QUEST_CITY_FACTIONS, STANDARD_RESIDENT_QUEST_CITY_IDS } from "../src/lib/cityxiv/residentQuests.js";
import {
  ADVENTURE_WORLD_VEIN_ZONE_IDS,
  getAdventureWorldVeinClue,
  getAdventureWorldVeinNodes,
  getAdventureWorldVeinZoneName,
} from "../src/lib/adventureWorldVeins.js";

const legacyAdventure = readFileSync(new URL("../src/pages/Avventura.jsx", import.meta.url), "utf8");
const expectedZones = ["Prato dei Sogni", "Bosco delle Ombre", "Monti di Cenere", "Valle Dorata"];

test("the 11 original faction cities each receive four unique Hidden Vein nodes", () => {
  const allNodes = [];
  for (const cityId of STANDARD_RESIDENT_QUEST_CITY_IDS) {
    const faction = RESIDENT_QUEST_CITY_FACTIONS[cityId];
    const nodes = getAdventureWorldVeinNodes(cityId, faction);
    assert.equal(nodes.length, 4, cityId + " must have one vein in each authored zone");
    assert.equal(new Set(nodes.map((node) => node.id)).size, 4);
    assert.deepEqual(nodes.map((node) => node.zoneId), ADVENTURE_WORLD_VEIN_ZONE_IDS);
    assert.ok(nodes.every((node) => node.cityId === cityId && node.faction === faction));
    assert.ok(nodes.every((node) => Number.isFinite(node.position.x) && Number.isFinite(node.position.z)));
    allNodes.push(...nodes);
  }
  assert.equal(allNodes.length, 44);
  assert.equal(new Set(allNodes.map((node) => node.id)).size, 44);
});

test("the four 3D regions preserve the original Avventura zone names", () => {
  assert.deepEqual(ADVENTURE_WORLD_VEIN_ZONE_IDS.map(getAdventureWorldVeinZoneName), expectedZones);
});

test("all 33 faction clues are restored verbatim from the legacy Avventura source", () => {
  for (const cityId of STANDARD_RESIDENT_QUEST_CITY_IDS) {
    const faction = RESIDENT_QUEST_CITY_FACTIONS[cityId];
    for (let clueIndex = 1; clueIndex <= 3; clueIndex += 1) {
      const clue = getAdventureWorldVeinClue(faction, clueIndex);
      assert.ok(clue, faction + " clue " + clueIndex + " must exist");
      assert.ok(legacyAdventure.includes(clue), faction + " clue " + clueIndex + " must match legacy copy");
    }
  }
  assert.equal(getAdventureWorldVeinClue("Natura", 0), null);
  assert.equal(getAdventureWorldVeinClue("Natura", 4), null);
  assert.equal(getAdventureWorldVeinClue("__proto__", 1), null);
});

test("private and non-faction destinations do not receive faction Hidden Vein nodes", () => {
  assert.deepEqual(getAdventureWorldVeinNodes("lumequieto", "Lumequieto"), []);
  assert.deepEqual(getAdventureWorldVeinNodes("arabnite", "Arabnite"), []);
  assert.deepEqual(getAdventureWorldVeinNodes("amargenta", "Amaro"), []);
  assert.deepEqual(getAdventureWorldVeinNodes("natura", "Robot"), []);
});

test("the renderer and server migration both enforce the shared Hidden Vein flow", () => {
  const renderer = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../supabase/migrations/202612020006_adventure_world_hidden_veins.sql", import.meta.url), "utf8");

  assert.match(renderer, /getAdventureWorldVeinNodes\(activeCity\.id,activeCity\.faction\)/);
  assert.match(renderer, /type:"hidden-vein"/);
  assert.match(route, /discoverHiddenVein\(sessionId/);
  assert.match(route, /chooseHiddenVein\(sessionId,choice\)/);
  assert.match(migration, /security definer/i);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /for update/i);
  assert.match(migration, /NOT_A_SESSION_MEMBER/);
  assert.match(migration, /HIDDEN_VEIN_CHOICE_PENDING/);
  assert.match(migration, /interval '2 seconds'/);
  assert.match(migration, /grant execute on function public\.adventure_world_discover_hidden_vein\(uuid,text,text\) to authenticated/i);
  assert.match(migration, /grant execute on function public\.adventure_world_choose_hidden_vein\(uuid,text\) to authenticated/i);
  assert.doesNotMatch(migration, /update public\.sognatore_card_instances/i);
  assert.doesNotMatch(migration, /delete from public\.sognatore_card_instances/i);
});
