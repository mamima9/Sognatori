import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, getAdventureWorldCity, getAdventureWorldCitySpawn, createAdventureWorldCityCatalog } from "../src/lib/adventureWorldCities.js";

test("the current city catalog exposes thirteen unique active districts", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 13);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size, 13);
  assert.equal(ADVENTURE_WORLD_CITY_IDS.includes("lumequieto"), false);
  for (const id of ADVENTURE_WORLD_CITY_IDS) assert.equal(getAdventureWorldCity(id)?.id, id);
  const spawn = getAdventureWorldCitySpawn("amargenta");
  assert.ok(Object.values(spawn).every(Number.isFinite));
  assert.equal(Object.isFrozen(spawn), true);
});

test("generated resident dialogue records are immutable snapshots", () => {
  const catalog = createAdventureWorldCityCatalog(
    [{ id: "demone" }],
    { demone: { npcs: [["Custode della Scintilla", "Proteggiamo la fornace."]] } },
  );
  const resident = catalog.find((city) => city.id === "demone")?.npcs[0];
  assert.ok(resident);
  assert.equal(Object.isFrozen(resident), true);
  assert.throws(() => { resident.dialogue = "overwritten"; }, TypeError);
  assert.equal(createAdventureWorldCityCatalog(
    [{ id: "demone" }],
    { demone: { npcs: [["Custode della Scintilla", "Proteggiamo la fornace."]] } },
  ).find((city) => city.id === "demone").npcs[0].dialogue, "Proteggiamo la fornace.");
});
