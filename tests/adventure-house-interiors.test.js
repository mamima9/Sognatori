import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  ADVENTURE_WORLD_CITY_HOUSE_SPOTS,
  ADVENTURE_WORLD_CITY_IDS,
} from "../src/lib/adventureWorldCities.js";

const interior = readFileSync(
  new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url),
  "utf8",
);
const route = readFileSync(
  new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url),
  "utf8",
);
const renderer = readFileSync(
  new URL("../src/components/Lumequieto3D.jsx", import.meta.url),
  "utf8",
);

test("all 14 destinations have six reachable house entry spots", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 14);
  assert.equal(ADVENTURE_WORLD_CITY_HOUSE_SPOTS.length, 6);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_HOUSE_SPOTS.map(([x, z]) => x + ":" + z)).size, 6);
  assert.match(renderer, /ADVENTURE_WORLD_CITY_HOUSE_SPOTS/);
  assert.match(renderer, /type:\s*["']house["']/);
});

test("each destination has a dedicated interior palette", () => {
  const themes = interior.match(/^(?:  )?(Natura|Robot|Demone|Nuvola|Umano|Luce|Dolce|Marino|Orso|Mago|Salato|Lumequieto|Arabnite|Amaro):\s*\{/gm) || [];
  assert.equal(themes.length, 14);
  for (const faction of ["Natura", "Robot", "Demone", "Nuvola", "Umano", "Luce", "Dolce", "Marino", "Orso", "Mago", "Salato", "Lumequieto", "Arabnite", "Amaro"]) {
    assert.ok(interior.includes(faction + ":{"), "missing interior palette for " + faction);
  }
});

test("all 14 destinations retain a city-specific authored house-book story", () => {
  const loreBlock = interior.match(/const HOUSE_BOOK_LORE = \{([\s\S]*?)\n\};/);
  assert.ok(loreBlock, "authored house-book lore registry must remain present");
  const inlineKeys = [...loreBlock[1].matchAll(/^\s{2}([a-z]+):\s*\{/gm)].map((match) => match[1]);
  const assignedKeys = [...interior.matchAll(/^HOUSE_BOOK_LORE\.([a-z]+)\s*=/gm)].map((match) => match[1]);
  const keys = [...inlineKeys, ...assignedKeys];
  assert.deepEqual(new Set(keys), new Set([
    "demone", "robot", "natura", "nuvola", "umano", "luce", "dolce",
    "marino", "orso", "mago", "salato", "lumequieto", "arabnite", "amargenta",
  ]));
  assert.equal(keys.length, 14);
  assert.match(interior, /nearBooks/);
  assert.match(interior, /LEGGI LIBRO/);
  assert.match(interior, /Chiudi libro/);
  assert.match(interior, /bookLore\.text/);
});

test("house interiors are opened from the unified real-time world event", () => {
  assert.match(route, /import AdventureHouseInterior from "@\/components\/game\/AdventureHouseInterior"/);
  assert.match(route, /event\.type === "house"/);
  assert.match(route, /setHouseInterior\(event\.house\)/);
  assert.match(route, /<AdventureHouseInterior house=\{houseInterior\}/);
});
