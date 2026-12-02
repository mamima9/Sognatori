import assert from "node:assert/strict";
import test from "node:test";

import {
  RESIDENT_QUEST_TARGET,
  acceptResidentQuest,
  advanceResidentQuest,
  completeResidentQuest,
  getResidentQuestCopy,
  getResidentQuestView,
  normalizeResidentQuests,
} from "../src/lib/cityxiv/residentQuests.js";

const cities = [
  { id: "natura", faction: "Natura" },
  { id: "demone", faction: "Demone" },
  { id: "robot", faction: "Robot" },
  { id: "nuvola", faction: "Nuvola" },
  { id: "umano", faction: "Umano" },
  { id: "luce", faction: "Luce" },
  { id: "dolce", faction: "Dolce" },
  { id: "marino", faction: "Marino" },
  { id: "orso", faction: "Orso" },
  { id: "mago", faction: "Mago" },
  { id: "salato", faction: "Salato" },
];

function acceptedQuest(cityId = "natura", faction = "Natura") {
  return acceptResidentQuest({}, cityId, faction, cities);
}

test("all eleven standard factions have authored resident requests", () => {
  const copies = cities.map((city) => getResidentQuestCopy(city.faction));
  assert.equal(copies.length, 11);
  assert.ok(copies.every((copy) => copy && copy.title && copy.request && copy.completion));
  assert.equal(new Set(copies.map((copy) => copy.title)).size, 11);
  assert.equal(getResidentQuestCopy("Amaro"), null);
  assert.equal(RESIDENT_QUEST_TARGET, 3);
});

test("a resident request starts once for a matching standard city", () => {
  const accepted = acceptedQuest();
  assert.deepEqual(accepted.natura, {
    status: "accepted",
    progress: 0,
    material: "Germogli",
  });
  assert.equal(acceptResidentQuest(accepted, "natura", "Natura", cities), null);
  assert.equal(acceptResidentQuest({}, "natura", "Demone", cities), null);
  assert.equal(acceptResidentQuest({}, "amaro", "Amaro", cities), null);
});

test("quest restore rejects malformed, mismatched and private-city records", () => {
  const restored = normalizeResidentQuests({
    natura: { status: "accepted", progress: 2, material: "Germogli" },
    demone: { status: "completed", progress: 3, material: "Braci" },
    robot: { status: "accepted", progress: 1, material: "Germogli" },
    nuvola: { status: "accepted", progress: 4, material: "Filamenti" },
    umano: { status: "completed", progress: 2, material: "Relitti" },
    amaro: { status: "accepted", progress: 1, material: "Frammenti" },
    broken: null,
  }, cities);

  assert.deepEqual(restored, {
    natura: { status: "accepted", progress: 2, material: "Germogli" },
    demone: { status: "completed", progress: 3, material: "Braci" },
  });
  assert.deepEqual(normalizeResidentQuests([], cities), {});
  assert.deepEqual(normalizeResidentQuests(null, cities), {});
});

test("only new matching-city materials advance an accepted request", () => {
  const accepted = acceptedQuest();
  assert.equal(advanceResidentQuest(accepted, "demone", "Demone", "Braci", 3, cities), null);
  assert.equal(advanceResidentQuest(accepted, "natura", "Natura", "Braci", 3, cities), null);
  assert.equal(advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 0, cities), null);
  assert.equal(advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 1.5, cities), null);

  const result = advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 2, cities);
  assert.deepEqual(result, {
    quests: { natura: { status: "accepted", progress: 2, material: "Germogli" } },
    gained: 2,
    progress: 2,
    ready: false,
  });
  assert.equal(accepted.natura.progress, 0);
});

test("request progress is capped at three and survives material spending", () => {
  const accepted = acceptedQuest();
  const first = advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 2, cities);
  const second = advanceResidentQuest(first.quests, "natura", "Natura", "Germogli", 5, cities);
  assert.equal(second.progress, 3);
  assert.equal(second.gained, 1);
  assert.equal(second.ready, true);
  assert.equal(advanceResidentQuest(second.quests, "natura", "Natura", "Germogli", 1, cities), null);
  assert.equal(getResidentQuestView(second.quests, "natura", "Natura").status, "ready");
});

test("only a ready request can be completed and completion is one-time", () => {
  const accepted = acceptedQuest();
  assert.equal(completeResidentQuest(accepted, "natura", cities), null);

  const ready = advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 3, cities);
  const completed = completeResidentQuest(ready.quests, "natura", cities);
  assert.deepEqual(completed.natura, {
    status: "completed",
    progress: 3,
    material: "Germogli",
  });
  assert.equal(getResidentQuestView(completed, "natura", "Natura").status, "completed");
  assert.equal(completeResidentQuest(completed, "natura", cities), null);
  assert.equal(acceptResidentQuest(completed, "natura", "Natura", cities), null);
});

test("unknown and prototype-like city keys stay inert", () => {
  const saved = JSON.parse('{"__proto__":{"status":"accepted","progress":3,"material":"Germogli"},"constructor":{"status":"accepted","progress":3,"material":"Germogli"}}');
  const normalized = normalizeResidentQuests(saved, cities);
  assert.deepEqual(normalized, {});
  assert.equal(Object.getPrototypeOf(normalized), Object.prototype);
  assert.equal(acceptResidentQuest({}, "__proto__", "Natura", cities), null);
});

test("quest copy and view safely handle unsupported factions and malformed completion", () => {
  assert.deepEqual(getResidentQuestView({}, "amaro", "Amaro"), {
    status: "unavailable",
    progress: 0,
    target: 3,
    material: null,
  });
  assert.deepEqual(getResidentQuestView({
    natura: { status: "completed", progress: 2, material: "Germogli" },
  }, "natura", "Natura"), {
    status: "available",
    progress: 0,
    target: 3,
    material: "Germogli",
  });
  assert.deepEqual(getResidentQuestView({}, "natura", "__proto__"), {
    status: "unavailable",
    progress: 0,
    target: 3,
    material: null,
  });
  assert.equal(getResidentQuestCopy("__proto__"), null);
  assert.equal(acceptResidentQuest({}, "fake", "__proto__", [
    { id: "fake", faction: "__proto__" },
  ]), null);
});
