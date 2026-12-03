import assert from "node:assert/strict";
import test from "node:test";

import {
  LEGACY_CITY_CHOICE_QUESTS,
  LEGACY_SECRET_HINTS,
  LEGACY_WORLD_EVENTS,
} from "../src/lib/legacyAdventureWorldContent.js";

test("preserves all eleven authored legacy city-choice quests without duplicates", () => {
  const ids = LEGACY_CITY_CHOICE_QUESTS.map((quest) => quest.cityId);
  assert.equal(LEGACY_CITY_CHOICE_QUESTS.length, 11);
  assert.equal(new Set(ids).size, 11);
  assert.deepEqual(ids, ["demone", "robot", "natura", "nuvola", "umano", "luce", "dolce", "marino", "orso", "mago", "salato"]);
  for (const quest of LEGACY_CITY_CHOICE_QUESTS) {
    assert.ok(quest.title && quest.description);
    assert.equal(quest.choices.length, 2);
    assert.ok(quest.choices.every(Boolean));
  }
});

test("preserves the five authored timed-event archetypes and eleven secret clues", () => {
  assert.equal(LEGACY_WORLD_EVENTS.length, 5);
  assert.equal(new Set(LEGACY_WORLD_EVENTS.map((event) => event.id)).size, 5);
  assert.deepEqual(LEGACY_WORLD_EVENTS.map((event) => event.id), ["meteor", "merchant", "wind", "echo", "festival"]);
  assert.ok(LEGACY_WORLD_EVENTS.some((event) => event.night));
  assert.ok(LEGACY_WORLD_EVENTS.some((event) => !event.night));
  assert.equal(LEGACY_SECRET_HINTS.length, 11);
  assert.equal(new Set(LEGACY_SECRET_HINTS).size, 11);
});

test("legacy narrative content is archival data, not silently reactivated local-only progression", async () => {
  const { readFileSync } = await import("node:fs");
  const component = readFileSync(new URL("../src/components/game/AdventureWorldSystems.jsx", import.meta.url), "utf8");
  assert.match(component, /return null/);
  const catalog = readFileSync(new URL("../src/lib/legacyAdventureWorldContent.js", import.meta.url), "utf8");
  assert.match(catalog, /non un sistema attivo/);
  assert.match(catalog, /localStorage/);
});

test("maps every authored choice quest to one of the eleven original faction cities", async () => {
  const { readFileSync } = await import("node:fs");
  const cities = readFileSync(new URL("../src/lib/adventureCampaignData.js", import.meta.url), "utf8");
  const cityIds = [...cities.matchAll(/\{ id:"([^"]+)", city:"[^"]+", faction:"(?!Amaro)[^"]+"/g)].map((match) => match[1]);
  const questIds = LEGACY_CITY_CHOICE_QUESTS.map((quest) => quest.cityId);
  assert.deepEqual(questIds, cityIds.filter((id) => questIds.includes(id)));
  assert.equal(cityIds.filter((id) => questIds.includes(id)).length, 11);
  assert.ok(!questIds.includes("amaro"), "Amargenta must not inherit a faction-city choice quest");
});
