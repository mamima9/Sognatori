import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const campaign = readFileSync(new URL("../src/lib/adventureCampaignData.js", import.meta.url), "utf8");
const cities = readFileSync(new URL("../src/lib/adventureWorldCities.js", import.meta.url), "utf8");
const houses = readFileSync(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8");

const legacyCityIds = ["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato"];
const extraCityIds = ["lumequieto","arabnite","amargenta"];
const allCityIds = [...legacyCityIds,...extraCityIds];

function dialoguePairs(block) {
  return [...block.matchAll(/\["([^"]+)",\s*"([^"]+)"\]/g)].map((match) => ({
    name: match[1],
    dialogue: match[2],
  }));
}

function sectionFor(source, start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, "missing source section: " + start);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, "missing end of source section: " + end);
  return source.slice(from, to);
}

test("all fourteen 3D cities are present in the world catalog", () => {
  for (const cityId of allCityIds) assert.match(cities, new RegExp('id: "' + cityId + '"'));
  assert.equal(allCityIds.length, 14);
});

test("all eleven legacy cities have six distinct authored resident conversations", () => {
  const lore = sectionFor(campaign, "export const ADVENTURE_FACTION_LORE = {", "\n};");
  for (const cityId of legacyCityIds) {
    const cityStart = lore.indexOf("\n  " + cityId + ": {");
    assert.notEqual(cityStart, -1, "missing lore for " + cityId);
    const npcs = lore.slice(cityStart).match(/npcs:\s*\[([\s\S]*?)\n\s*\]/);
    assert.ok(npcs, cityId + " has no authored NPC dialogue list");
    const pairs = dialoguePairs(npcs[1]);
    assert.equal(pairs.length, 6, cityId + " must have six residents");
    assert.equal(new Set(pairs.map((entry) => entry.name)).size, 6, cityId + " has duplicate resident names");
    assert.equal(new Set(pairs.map((entry) => entry.dialogue)).size, 6, cityId + " has repeated resident dialogue");
    for (const entry of pairs) assert.ok(entry.dialogue.length >= 35, cityId + "/" + entry.name + " has incomplete dialogue");
  }
});

test("Lumequieto, Arabnite and Amargenta each have six unique resident conversations", () => {
  const extras = sectionFor(cities, "const EXTRA_NPCS = {", "\n};");
  for (const cityId of extraCityIds) {
    const cityBlock = sectionFor(extras, "\n  " + cityId + ": [", "\n  ],");
    const pairs = dialoguePairs(cityBlock);
    assert.equal(pairs.length, 6, cityId + " must have six residents");
    assert.equal(new Set(pairs.map((entry) => entry.name)).size, 6, cityId + " has duplicate resident names");
    assert.equal(new Set(pairs.map((entry) => entry.dialogue)).size, 6, cityId + " has repeated resident dialogue");
    for (const entry of pairs) assert.ok(entry.dialogue.length >= 35, cityId + "/" + entry.name + " has incomplete dialogue");
  }
});

test("house books and resident conversations use city, resident and house identity", () => {
  assert.match(houses, /const HOUSE_BOOKS=/);
  assert.match(houses, /const HOUSE_RESIDENT_ASIDES=/);
  assert.match(houses, /const bookTitle=book\[0\].*house\?\.city\?\.city.*residentName.*houseNumber/);
  assert.match(houses, /const bookDialogue=.*residentName.*houseNumber/);
  assert.match(houses, /const residentDialogue=.*HOUSE_RESIDENT_ASIDES/);
  assert.match(houses, /title:bookTitle,text:bookDialogue/);
  assert.match(houses, /title:residentName\+" · Casa "\+houseNumber,text:residentDialogue/);
});
