import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const renderer = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");

test("hidden veins are no longer spawned or interactive in district worlds", () => {
  assert.doesNotMatch(renderer, /getAdventureWorldVeinNodes|addHiddenVeinNode|hidden-vein|hiddenVeinProgress|hiddenVeinGroups/);
  assert.doesNotMatch(route, /hiddenVein|hidden-vein|discoverHiddenVein|chooseHiddenVein|VENA NASCOSTA/);
  assert.doesNotMatch(session, /discoverHiddenVein|chooseHiddenVein|adventure_world_discover_hidden_vein|adventure_world_choose_hidden_vein/);
});

test("removing veins preserves resident resources, quests and district attractions", () => {
  assert.match(renderer, /getResidentQuestResourceNodes\(activeCity\.id,activeCity\.faction\)/);
  assert.match(renderer, /addResidentResourceNode\(activeCity,node\)/);
  assert.match(renderer, /legacySpecials\.forEach\(\(item,index\)=>addLegacyCitySpecial\(activeCity,item,index\)\)/);
  assert.match(route, /residentQuestRecords/);
});
