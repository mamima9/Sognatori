import assert from "node:assert/strict";
import test from "node:test";

import {
  EXPEDITION_MATERIAL_BY_FACTION,
  FIELD_KIT_BONUS,
  getExpeditionClueReward,
  getHiddenVeinChoice,
  getKitRecipe,
  getValidPendingEnvironmentalEvent,
  normalizeExpeditionMaterials,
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

test("restores a valid second-clue event as a normalized snapshot", () => {
  assert.deepEqual(getValidPendingEnvironmentalEvent(validSave(), config), {
    city: "Verdelume",
    zone: "Prato dei Sogni",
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
