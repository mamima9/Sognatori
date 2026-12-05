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

test("all 84 city residents have globally unique authored dialogue", () => {
  const campaignSource = readFileSync(new URL("../src/lib/adventureCampaignData.js", import.meta.url), "utf8");
  const citySource = readFileSync(new URL("../src/lib/adventureWorldCities.js", import.meta.url), "utf8");
  const legacyIds = ["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato"];
  const allDialogues = [];
  for (const cityId of legacyIds) {
    const start = campaignSource.indexOf("\n  " + cityId + ": {");
    const block = campaignSource.slice(start);
    const match = block.match(/npcs:\s*\[([\s\S]*?)\n\s*\]/);
    allDialogues.push(...dialoguePairs(match?.[1] || "").map((entry) => entry.dialogue));
  }
  const extras = citySource.split("const EXTRA_NPCS = {")[1]?.split("\n};")[0] || "";
  for (const cityId of ["lumequieto","arabnite","amargenta"]) {
    const start = extras.indexOf("\n  " + cityId + ": [");
    const end = extras.indexOf("\n  ],", start);
    allDialogues.push(...dialoguePairs(extras.slice(start, end)).map((entry) => entry.dialogue));
  }
  assert.equal(allDialogues.length, 84);
  assert.equal(new Set(allDialogues).size, 84);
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

test("all 64 official Sognatori have their own authored encounter dialogue", () => {
  const rosterSource = readFileSync(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");
  const rosterBlock = rosterSource.split("export const ROSTER = [")[1]?.split("\n];")[0] || "";
  const rosterIds = [...rosterBlock.matchAll(/id:\s*"([^"]+)"/g)].map((match) => match[1]);
  const dialogueSource = readFileSync(new URL("../src/lib/adventureSognatoreDialogues.js", import.meta.url), "utf8");
  const dialogueBlock = dialogueSource.split("export const ADVENTURE_SOGNATORE_DIALOGUES = Object.freeze({")[1]?.split("\n});")[0] || "";
  const dialogueEntries = [...dialogueBlock.matchAll(/^\s*(?:"([^"]+)"|([a-z0-9-]+)):\s*"([^"]+)",?$/gm)]
    .map((match) => ({ id: match[1] || match[2], dialogue: match[3] }));

  assert.equal(rosterIds.length, 64, "the official roster must remain 64 Sognatori");
  assert.equal(dialogueEntries.length, 64, "every Sognatore must have an authored line");
  assert.deepEqual(new Set(dialogueEntries.map((entry) => entry.id)), new Set(rosterIds));
  assert.equal(new Set(dialogueEntries.map((entry) => entry.dialogue)).size, 64, "Sognatore dialogues must all be unique");
  for (const entry of dialogueEntries) assert.ok(entry.dialogue.length >= 50, entry.id + " dialogue is too short");
});

test("wild encounters display the Sognatore's authored dialogue rather than a generic template", () => {
  const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(world, /getAdventureSognatoreDialogue\(sognatore\)/);
  assert.match(world, /dialogue:characterDialogue/);
  assert.doesNotMatch(world, /sognatore\.nome\+" ti ha notato vicino a "/);
});

test("the wild encounter panel visibly presents the authored Sognatore dialogue", () => {
  const encounter = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");
  assert.match(encounter, /wildEncounter\.dialogue\s*&&\s*<p/);
  assert.match(encounter, /\{wildEncounter\.dialogue\}/);
});

test("all 64 Sognatori have a distinct three-step recruitment conversation", () => {
  const rosterSource = readFileSync(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");
  const rosterBlock = rosterSource.split("export const ROSTER = [")[1]?.split("\n];")[0] || "";
  const rosterIds = [...rosterBlock.matchAll(/id:\s*"([^"]+)"/g)].map((match) => match[1]);
  const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");
  const start = campaign.indexOf("const WILD_RECRUIT_QUESTS = {");
  const end = campaign.indexOf("\n};", start);
  const questBlock = campaign.slice(start, end);
  const quests = [...questBlock.matchAll(/^\s*"([^"]+)":\s*\{ clue: "([^"]+)", task: "([^"]+)", choices:/gm)]
    .map((match) => ({ id: match[1], clue: match[2], task: match[3] }));
  assert.equal(quests.length, 64);
  assert.deepEqual(new Set(quests.map((quest) => quest.id)), new Set(rosterIds));
  assert.equal(new Set(quests.map((quest) => quest.clue)).size, 64);
  assert.match(campaign, /return WILD_RECRUIT_QUESTS\[sognatore\?\.id\] \|\| null/);
  assert.doesNotMatch(campaign, /WILD_RECRUIT_QUESTS\.adlimago/);
});

test("public city shops and archives have dedicated walk-in interiors", () => {
  const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(world, /addCivicBuilding\(-12,-29,"market",0\)/);
  assert.match(world, /addCivicBuilding\(12,-29,"archive",1\)/);
  assert.match(world, /buildingType:kind/);
  assert.ok(world.includes('interiorId:activeCity.id+"-"+kind'));
  assert.match(houses, /const buildingType=house\?\.buildingType\|\|"home"/);
  assert.match(houses, /const variant=isMarket\?3:isArchive\?5/);
  assert.match(houses, /if\(isMarket\)/);
  assert.match(houses, /if\(isArchive\)/);
  assert.match(houses, /isMarket\?"BOTTEGA":isArchive\?"ARCHIVIO"/);
});
