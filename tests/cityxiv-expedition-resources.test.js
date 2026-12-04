import assert from "node:assert/strict";
import test from "node:test";

import {
  EXPEDITION_MATERIAL_BY_FACTION,
  FIELD_KIT_BONUS,
  getExpeditionClueReward,
  getHiddenVeinChoice,
  getHiddenVeinPresentation,
  getKitRecipe,
  getValidPendingEnvironmentalEvent,
  normalizeExpeditionMaterials,
  normalizeExpeditionDiscoveries,
  prependExpeditionLog,
  normalizeExpeditionLog,
  advanceExpeditionClock,
  hasExpeditionClockMinuteChanged,
} from "../src/lib/cityxiv/expeditionResources.js";

const city = { id: "natura", city: "Verdelume", faction: "Natura" };
const clues = {
  Natura: [
    "Le radici convergono verso una piccola radura nascosta.",
    "Un seme raro è caduto vicino a una traccia di animali.",
    "Il muschio forma una freccia naturale verso un passaggio poco battuto.",
  ],
};
const zones = [{ name: "Prato dei Sogni" }, { name: "Bosco delle Ombre" }];

const config = {
  availableCities: [city],
  discoveryClues: clues,
  zones,
  playerSize: 30,
  worldWidth: 3600,
  worldHeight: 2400,
};

function validSave() {
  const turn = 4;
  const zone = "Prato dei Sogni";
  return {
    expeditionTurn: turn,
    expeditionDiscoveries: {
      ["natura:" + zone]: {
        city: city.city,
        zone,
        clues: clues.Natura.slice(0, 2),
        lastTurn: turn,
      },
    },
    pendingEnvironmentalEvent: {
      city: city.city,
      zone,
      material: "Germogli",
      mapId: city.id,
      playerPosition: { x: 1450, y: 1100 },
      turn,
    },
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

test("all standard factions have one explicit expedition material", () => {
  assert.deepEqual(Object.keys(EXPEDITION_MATERIAL_BY_FACTION).sort(), [
    "Demone", "Dolce", "Luce", "Mago", "Marino", "Natura",
    "Nuvola", "Orso", "Robot", "Salato", "Umano",
  ]);
  assert.equal(FIELD_KIT_BONUS, 3);
});

test("all eleven factions have distinct, safe Hidden Vein presentation", () => {
  const factions = Object.keys(EXPEDITION_MATERIAL_BY_FACTION);
  const presentations = factions.map((faction) =>
    getHiddenVeinPresentation(faction, EXPEDITION_MATERIAL_BY_FACTION[faction])
  );

  assert.equal(presentations.length, 11);
  assert.equal(new Set(presentations.map((item) => item.title)).size, 11);
  for (const presentation of presentations) {
    assert.match(presentation.accent, /^#[0-9a-f]{6}$/i);
    assert.ok(presentation.sigil.length > 0);
    assert.ok(presentation.description.includes(
      EXPEDITION_MATERIAL_BY_FACTION[factions[presentations.indexOf(presentation)]]
    ));
    assert.ok(!presentation.description.includes("{material}"));
  }
  assert.ok(getHiddenVeinPresentation("Natura", "Germogli").description.includes("Germogli"));
  assert.equal(getHiddenVeinPresentation("Amaro", "Frammenti"), null);
  assert.equal(getHiddenVeinPresentation("__proto__", "Rune"), null);
});

test("restores a valid second-clue event as a normalized snapshot", () => {
  assert.deepEqual(getValidPendingEnvironmentalEvent(validSave(), config), {
    city: "Verdelume",
    zone: "Prato dei Sogni",
    faction: "Natura",
    material: "Germogli",
    mapId: "natura",
    playerPosition: { x: 1450, y: 1100 },
    turn: 4,
  });
});

test("rejects absent, malformed and non-standard map events", () => {
  assert.equal(getValidPendingEnvironmentalEvent({}, config), null);
  const malformed = validSave();
  malformed.pendingEnvironmentalEvent = [];
  assert.equal(getValidPendingEnvironmentalEvent(malformed, config), null);
  const privateMap = validSave();
  privateMap.pendingEnvironmentalEvent.mapId = "amaro";
  assert.equal(getValidPendingEnvironmentalEvent(privateMap, config), null);
});

test("rejects city, faction-material, zone and turn mismatches", () => {
  const cases = [
    (save) => { save.pendingEnvironmentalEvent.city = "Altacielo"; },
    (save) => { save.pendingEnvironmentalEvent.material = "Rune"; },
    (save) => { save.pendingEnvironmentalEvent.faction = "Robot"; },
    (save) => { save.pendingEnvironmentalEvent.zone = "Zona inventata"; },
    (save) => { save.pendingEnvironmentalEvent.turn = 5; },
    (save) => { save.expeditionTurn = 5; },
    (save) => { save.expeditionDiscoveries["natura:Prato dei Sogni"].lastTurn = 3; },
  ];
  for (const mutate of cases) {
    const save = validSave();
    mutate(save);
    assert.equal(getValidPendingEnvironmentalEvent(save, config), null);
  }
});

test("rejects fabricated, duplicated, reordered, missing or extra clue evidence", () => {
  const cases = [
    (save) => { save.expeditionDiscoveries["natura:Prato dei Sogni"].clues[0] = "Indizio inventato"; },
    (save) => { save.expeditionDiscoveries["natura:Prato dei Sogni"].clues.reverse(); },
    (save) => { save.expeditionDiscoveries["natura:Prato dei Sogni"].clues[1] = clues.Natura[0]; },
    (save) => { save.expeditionDiscoveries["natura:Prato dei Sogni"].clues.pop(); },
    (save) => { save.expeditionDiscoveries["natura:Prato dei Sogni"].clues.push(clues.Natura[2]); },
    (save) => { delete save.expeditionDiscoveries["natura:Prato dei Sogni"]; },
  ];
  for (const mutate of cases) {
    const save = validSave();
    mutate(save);
    assert.equal(getValidPendingEnvironmentalEvent(save, config), null);
  }
});

test("rejects invalid or out-of-bounds player coordinates", () => {
  const cases = [
    (position) => { position.x = 29; },
    (position) => { position.x = 3571; },
    (position) => { position.y = 0; },
    (position) => { position.y = 2371; },
    (position) => { position.x = Number.NaN; },
  ];
  for (const mutate of cases) {
    const save = validSave();
    mutate(save.pendingEnvironmentalEvent.playerPosition);
    assert.equal(getValidPendingEnvironmentalEvent(save, config), null);
  }
});

test("rejects unknown faction mappings instead of guessing a resource", () => {
  const unknownFactionConfig = {
    ...config,
    availableCities: [{ id: "unknown", city: "Città ignota", faction: "Sconosciuta" }],
  };
  const save = validSave();
  save.pendingEnvironmentalEvent.mapId = "unknown";
  save.pendingEnvironmentalEvent.city = "Città ignota";
  assert.equal(getValidPendingEnvironmentalEvent(save, unknownFactionConfig), null);
});

test("field-kit recipe consumes three units in stable inventory order", () => {
  assert.deepEqual(getKitRecipe({ Germogli: 2, Braci: 2 }), {
    nextBag: { Braci: 1 },
    consumed: [{ name: "Germogli", amount: 2 }, { name: "Braci", amount: 1 }],
    remaining: 0,
  });
});

test("field-kit recipe reports shortages and ignores malformed counts", () => {
  assert.deepEqual(getKitRecipe({ Germogli: 1.8, Braci: -2, Rune: "bad" }), {
    nextBag: {},
    consumed: [{ name: "Germogli", amount: 1 }],
    remaining: 2,
  });
});

test("Hidden Vein accepts only the three authored choices with explicit costs", () => {
  assert.deepEqual(getHiddenVeinChoice("safe"), { bonus: 1, actionCost: 0 });
  assert.deepEqual(getHiddenVeinChoice("deep"), { bonus: 3, actionCost: 1 });
  assert.deepEqual(getHiddenVeinChoice("skip"), { bonus: 0, actionCost: 0 });
  assert.equal(getHiddenVeinChoice("grant-999"), null);
  assert.equal(getHiddenVeinChoice("__proto__"), null);
});


test("field-kit crafting ignores and preserves unknown legacy inventory entries", () => {
  const recipe = getKitRecipe({ Frammenti: 9, Germogli: 2, Braci: 1 });
  assert.deepEqual(recipe, {
    nextBag: { Frammenti: 9 },
    consumed: [{ name: "Germogli", amount: 2 }, { name: "Braci", amount: 1 }],
    remaining: 0,
  });

  const legacyOnly = getKitRecipe({ Frammenti: 3 });
  assert.deepEqual(legacyOnly.consumed, []);
  assert.equal(legacyOnly.remaining, 3);
  assert.deepEqual(legacyOnly.nextBag, { Frammenti: 3 });
});

test("special-city quest materials can also be converted into a field kit", () => {
  const recipe = getKitRecipe({ Lanterne: 1, Caramelle: 1, Chicchi: 1 });
  assert.deepEqual(recipe, {
    nextBag: {},
    consumed: [
      { name: "Lanterne", amount: 1 },
      { name: "Caramelle", amount: 1 },
      { name: "Chicchi", amount: 1 },
    ],
    remaining: 0,
  });
});

test("inventory normalization rejects booleans and empty values but keeps numeric strings", () => {
  assert.deepEqual(normalizeExpeditionMaterials({
    Germogli: true,
    Braci: null,
    Rune: "",
    Sale: "2.9",
    Pelli: 1.8,
    Relitti: -1,
    Filamenti: "invalid",
  }), {
    Sale: 2,
    Pelli: 1,
  });
});

test("prototype-like legacy keys stay inert data and cannot fund a field kit", () => {
  const bag = JSON.parse('{"__proto__":4,"constructor":2,"Germogli":true}');
  const recipe = getKitRecipe(bag);
  assert.equal(recipe.remaining, 3);
  assert.deepEqual(recipe.consumed, []);
  assert.equal(Object.getPrototypeOf(recipe.nextBag), Object.prototype);
  assert.equal(Object.prototype.hasOwnProperty.call(recipe.nextBag, "__proto__"), true);
  assert.equal(recipe.nextBag.__proto__, 4);
  assert.equal(Object.prototype.hasOwnProperty.call(recipe.nextBag, "constructor"), true);
  assert.equal(recipe.nextBag.constructor, 2);
});


test("expedition log appends newest decisions immediately and keeps a bounded history", () => {
  const previous = Array.from({ length: 24 }, (_, index) => ({ action: "azione " + index }));
  const newest = { action: "Raccogli campione", turn: 7 };
  const next = prependExpeditionLog(previous, newest);

  assert.equal(next.length, 24);
  assert.deepEqual(next[0], {
    turn: 7,
    city: "Luogo sconosciuto",
    zone: "Zona sconosciuta",
    action: "Raccogli campione",
    detail: "",
  });
  assert.deepEqual(next[23], {
    turn: 1,
    city: "Luogo sconosciuto",
    zone: "Zona sconosciuta",
    action: "azione 22",
    detail: "",
  });
  assert.equal(previous.length, 24);
  assert.equal(previous[0].action, "azione 0");
});

test("normalizes malformed saved journal rows into render-safe records", () => {
  const normalized = normalizeExpeditionLog([
    null,
    "not an entry",
    42,
    [],
    {
      turn: "bad",
      city: { label: "object" },
      zone: ["array"],
      action: "Esplora",
      detail: { nested: true },
      actionsRemaining: 9,
      createdAt: "yesterday",
    },
    {
      turn: 8,
      city: "Verdelume",
      zone: "Prato dei Sogni",
      action: "Esplora",
      detail: " +2 Germogli ",
      actionsRemaining: 2,
      createdAt: 1234,
    },
  ]);

  assert.deepEqual(normalized, [
    {
      turn: 1,
      city: "Luogo sconosciuto",
      zone: "Zona sconosciuta",
      action: "Esplora",
      detail: "",
    },
    {
      turn: 8,
      city: "Verdelume",
      zone: "Prato dei Sogni",
      action: "Esplora",
      detail: " +2 Germogli ",
      actionsRemaining: 2,
      createdAt: 1234,
    },
  ]);
  assert.deepEqual(normalizeExpeditionLog([{ action: { nested: true } }]), []);
  assert.equal(normalizeExpeditionLog([], 0).length, 0);
});

test("expedition log safely recovers from malformed saved history", () => {
  const newest = { action: "Esplora" };
  const expected = [{
    turn: 1,
    city: "Luogo sconosciuto",
    zone: "Zona sconosciuta",
    action: "Esplora",
    detail: "",
  }];
  assert.deepEqual(prependExpeditionLog(null, newest), expected);
  assert.deepEqual(prependExpeditionLog({ invalid: true }, newest), expected);
  assert.deepEqual(prependExpeditionLog([null, { action: { nested: true } }], newest), expected);
});


test("expedition clock wraps across midnight without losing fractional time", () => {
  assert.equal(advanceExpeditionClock(23.5, 1), 0.5);
  assert.equal(advanceExpeditionClock(8.25, 0.5), 8.75);
  assert.equal(advanceExpeditionClock(0.25, -0.5), 23.75);
  assert.equal(advanceExpeditionClock(Number.NaN, 1), null);
});
test("clue rewards alternate by discovery and include the exact field-kit bonus", () => {
  assert.deepEqual(getExpeditionClueReward(0, 0), { amount: 1, kitUsed: false, kitBonus: 0 });
  assert.deepEqual(getExpeditionClueReward(1, 0), { amount: 2, kitUsed: false, kitBonus: 0 });
  assert.deepEqual(getExpeditionClueReward(2, 0), { amount: 1, kitUsed: false, kitBonus: 0 });
  assert.deepEqual(getExpeditionClueReward(0, 1), { amount: 4, kitUsed: true, kitBonus: 3 });
  assert.deepEqual(getExpeditionClueReward(1, 2), { amount: 5, kitUsed: true, kitBonus: 3 });
});

test("clue reward calculation rejects invalid discovery indices and never invents a kit", () => {
  assert.equal(getExpeditionClueReward(-1, 1), null);
  assert.equal(getExpeditionClueReward(1.5, 1), null);
  assert.deepEqual(getExpeditionClueReward(0, -2), { amount: 1, kitUsed: false, kitBonus: 0 });
  assert.deepEqual(getExpeditionClueReward(0, "1"), { amount: 1, kitUsed: false, kitBonus: 0 });
});
test("clock display updates only when the visible minute changes, including midnight", () => {
  assert.equal(hasExpeditionClockMinuteChanged(9.001, 9.015), false);
  assert.equal(hasExpeditionClockMinuteChanged(9.015, 9.017), true);
  assert.equal(hasExpeditionClockMinuteChanged(23.999, 0.001), true);
  assert.equal(hasExpeditionClockMinuteChanged(Number.NaN, 10), false);
});


test("discovery normalization preserves a valid authored clue prefix", () => {
  const normalized = normalizeExpeditionDiscoveries({
    "natura:Prato dei Sogni": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: clues.Natura.slice(0, 2),
      lastTurn: 3,
      ignoredField: { unsafe: true },
    },
  }, { ...config, currentTurn: 4 });

  assert.deepEqual(normalized, {
    "natura:Prato dei Sogni": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: clues.Natura.slice(0, 2),
      lastTurn: 3,
    },
  });
});

test("discovery normalization safely rejects malformed containers and rows", () => {
  assert.deepEqual(normalizeExpeditionDiscoveries(null, config), {});
  assert.deepEqual(normalizeExpeditionDiscoveries([], config), {});
  assert.deepEqual(normalizeExpeditionDiscoveries("invalid", config), {});
  assert.deepEqual(normalizeExpeditionDiscoveries({
    "natura:Prato dei Sogni": null,
    "natura:Bosco delle Ombre": [],
    "natura:Zona Vuota": { city: "Verdelume", zone: "Zona Vuota", clues: "not-an-array" },
    "natura:Zona non autorizzata": {
      city: "Verdelume",
      zone: "Zona non autorizzata",
      clues: clues.Natura.slice(0, 1),
    },
    "unknown:Prato dei Sogni": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: clues.Natura.slice(0, 1),
    },
  }, config), {});
});

test("discovery normalization rejects mismatched city and record keys", () => {
  assert.deepEqual(normalizeExpeditionDiscoveries({
    "natura:Prato dei Sogni": {
      city: "Altacielo",
      zone: "Prato dei Sogni",
      clues: clues.Natura.slice(0, 1),
    },
    "natura:Bosco delle Ombre": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: clues.Natura.slice(0, 1),
    },
  }, config), {});
});

test("discovery normalization truncates fabricated or reordered clue sequences", () => {
  const normalized = normalizeExpeditionDiscoveries({
    "natura:Prato dei Sogni": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: [clues.Natura[0], "Indizio inventato", clues.Natura[2]],
      lastTurn: 4,
    },
    "natura:Bosco delle Ombre": {
      city: "Verdelume",
      zone: "Bosco delle Ombre",
      clues: [clues.Natura[1], clues.Natura[0]],
      lastTurn: 4,
    },
  }, config);

  assert.deepEqual(normalized, {
    "natura:Prato dei Sogni": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: [clues.Natura[0]],
      lastTurn: 4,
    },
  });
});

test("discovery normalization rejects zones outside the authored expedition map", () => {
  const normalized = normalizeExpeditionDiscoveries({
    "natura:Zona inventata": {
      city: "Verdelume",
      zone: "Zona inventata",
      clues: clues.Natura.slice(0, 2),
      lastTurn: 2,
    },
  }, { ...config, currentTurn: 4 });

  assert.deepEqual(normalized, {});
});

test("discovery normalization drops impossible future turns but retains valid clues", () => {
  const normalized = normalizeExpeditionDiscoveries({
    "natura:Prato dei Sogni": {
      city: "Verdelume",
      zone: "Prato dei Sogni",
      clues: clues.Natura.slice(0, 2),
      lastTurn: 99,
    },
  }, { ...config, currentTurn: 4 });

  assert.deepEqual(normalized["natura:Prato dei Sogni"], {
    city: "Verdelume",
    zone: "Prato dei Sogni",
    clues: clues.Natura.slice(0, 2),
  });
});
