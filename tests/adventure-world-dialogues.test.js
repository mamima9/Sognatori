import assert from "node:assert/strict";
import test from "node:test";

import { ADVENTURE_CITIES, ADVENTURE_FACTION_LORE } from "../src/lib/adventureCampaignData.js";
import {
  ADVENTURE_WORLD_CITY_OPTIONS,
  createAdventureWorldCityCatalog,
} from "../src/lib/adventureWorldCities.js";

test("all fourteen 3D cities have six named residents with authored, distinct dialogue", () => {
  const catalog = createAdventureWorldCityCatalog(
    ADVENTURE_CITIES.filter((city) => city.id !== "amaro"),
    ADVENTURE_FACTION_LORE,
  );

  assert.equal(catalog.length, 14);
  for (const city of catalog) {
    assert.equal(city.npcs.length, 6, city.id + " must have six residents");
    const names = city.npcs.map((npc) => npc.name.trim());
    const dialogue = city.npcs.map((npc) => npc.dialogue.trim());
    assert.equal(new Set(names).size, 6, city.id + " has duplicate resident names");
    assert.equal(new Set(dialogue).size, 6, city.id + " has repeated resident dialogue");
    for (const npc of city.npcs) {
      assert.ok(npc.name.length >= 2, city.id + " has an unnamed resident");
      assert.ok(npc.dialogue.length >= 35, city.id + "/" + npc.name + " has generic or incomplete dialogue");
      assert.doesNotMatch(npc.dialogue, /questa casa custodisce una storia|benvenuto\. questa casa/i);
    }
  }
});

test("each city resident is assigned a stable city-scoped identity", () => {
  const catalog = createAdventureWorldCityCatalog(
    ADVENTURE_CITIES.filter((city) => city.id !== "amaro"),
    ADVENTURE_FACTION_LORE,
  );
  const ids = catalog.flatMap((city) => city.npcs.map((npc) => npc.id));
  assert.equal(ids.length, 84);
  assert.equal(new Set(ids).size, 84);
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) {
    assert.ok(catalog.some((entry) => entry.id === city.id), "missing city " + city.id);
  }
});

test("house books and resident conversations use city, resident and house identity", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8");
  assert.match(source, /const HOUSE_BOOKS=/);
  assert.match(source, /const HOUSE_RESIDENT_ASIDES=/);
  assert.match(source, /const bookTitle=book\[0\].*house\?\.city\?\.city.*residentName.*houseNumber/);
  assert.match(source, /const bookDialogue=.*residentName.*houseNumber/);
  assert.match(source, /const residentDialogue=.*HOUSE_RESIDENT_ASIDES/);
  assert.match(source, /title:bookTitle,text:bookDialogue/);
  assert.match(source, /title:residentName\+" · Casa "\+houseNumber,text:residentDialogue/);
});
