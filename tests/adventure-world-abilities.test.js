import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { ROSTER } from "../src/lib/sognatoriData.js";
import {
  ADVENTURE_WORLD_ABILITIES,
  getAdventureWorldAbility,
  getAdventureWorldAbilityCoverage,
} from "../src/lib/adventureWorldAbilities.js";

test("the 3D catalog records all eleven implemented traversal abilities", () => {
  assert.deepEqual(Object.keys(ADVENTURE_WORLD_ABILITIES).sort(), [
    "cancucc",
    "cervio",
    "gunvallo",
    "lumen",
    "moci-moci",
    "piocino",
    "ripple",
    "rullino",
    "sanlegno",
    "talpitrippa",
    "trix",
  ]);
  for (const [id, ability] of Object.entries(ADVENTURE_WORLD_ABILITIES)) {
    assert.ok(ability.name, id);
    assert.ok(ability.icon, id);
    assert.ok(ability.label, id);
    assert.ok(ability.activation, id);
    assert.ok(ability.behavior, id);
    if (!ability.passive) assert.equal(ability.activation, "F", id);
  }
});

test("Trix and Lumen emit passive ambient light", () => {
  for (const id of ["trix", "lumen"]) {
    const ability = getAdventureWorldAbility(id);
    assert.equal(ability.id, "glow");
    assert.equal(ability.passive, true);
    assert.equal(ability.activation, "Passiva");
    assert.match(ability.behavior, /luce soffusa/i);
  }
});

test("Sanlegno can ignite and intensify nearby torches", () => {
  const ability = getAdventureWorldAbility("sanlegno");
  assert.equal(ability.id, "flame-boost");
  assert.match(ability.behavior, /accende le torce/i);
  assert.match(ability.behavior, /ravviva le fiamme/i);
});

test("Cancucc performs a hare-like dash and forward dive", () => {
  const ability = getAdventureWorldAbility("cancucc");
  assert.equal(ability.id, "hare-dive");
  assert.match(ability.behavior, /scatto rapidissimo/i);
  assert.match(ability.behavior, /tuffo in avanti/i);
});

test("Gunvallo keeps the candy-shot to bazaar-coin reward loop", () => {
  const ability = getAdventureWorldAbility("gunvallo");
  assert.equal(ability.id, "candy-shot");
  assert.match(ability.behavior, /caramella/i);
  assert.match(ability.behavior, /barattolo/i);
  assert.match(ability.behavior, /moneta/i);
  assert.equal(ability.rewardRpc, "sognatore_arabnite_claim_jar");
});

test("Piocino keeps sustained flight as a distinct traversal ability", () => {
  const ability = getAdventureWorldAbility("piocino");
  assert.equal(ability.id, "flight");
  assert.equal(ability.hold, "Spazio");
  assert.match(ability.behavior, /in volo/i);
  assert.match(ability.behavior, /in volo/i);
  assert.equal(ability.world, "Tutti i distretti");
});

test("the catalog IDs exist in the official roster and leaves the rest visible as backlog", () => {
  const coverage = getAdventureWorldAbilityCoverage(ROSTER);
  assert.equal(coverage.total, ROSTER.length);
  assert.equal(coverage.implemented.length, Object.keys(ADVENTURE_WORLD_ABILITIES).length);
  assert.equal(coverage.pending.length, ROSTER.length - coverage.implemented.length);
  assert.ok(coverage.implemented.every((id) => ROSTER.some((sognatore) => sognatore.id === id)));
  assert.ok(coverage.pending.every((id) => getAdventureWorldAbility(id) === null));
});

test("unknown and malformed character IDs never receive a fabricated ability", () => {
  assert.equal(getAdventureWorldAbility("not-a-sognatore"), null);
  assert.equal(getAdventureWorldAbility("__proto__"), null);
  assert.equal(getAdventureWorldAbility(null), null);
  assert.equal(getAdventureWorldAbility(42), null);
  assert.deepEqual(getAdventureWorldAbilityCoverage(null), {
    total: 0,
    implemented: [],
    pending: [],
    implementedCount: 0,
    pendingCount: 0,
    coverage: 0,
  });
});

test("the full 64-character field-ability audit stays explicit", () => {
  const coverage = getAdventureWorldAbilityCoverage(ROSTER);
  assert.equal(ROSTER.length, 64, "the canonical character roster must remain intact");
  assert.equal(coverage.implemented.length, 11);
  assert.equal(coverage.pending.length, 53);
  assert.equal(coverage.implemented.length + coverage.pending.length, 64);
});


test("the Amargenta touch ability button dispatches the same F key on press and release", () => {
  const source = readFileSync(new URL("../src/pages/Amargenta3D.jsx", import.meta.url), "utf8");
  assert.match(source, /onPointerDown=\{e=>\{e\.preventDefault\(\);if\(controlsLockedRef\.current\)return;window\.dispatchEvent\(new KeyboardEvent\("keydown",\{code:"KeyF"\}\)\);\}\}/);
  assert.match(source, /onPointerUp=\{\(\)=>window\.dispatchEvent\(new KeyboardEvent\("keyup",\{code:"KeyF"\}\)\)\}/);
  assert.match(source, /onPointerCancel=\{\(\)=>window\.dispatchEvent\(new KeyboardEvent\("keyup",\{code:"KeyF"\}\)\)\}/);
  assert.match(source, /onLostPointerCapture=\{\(\)=>window\.dispatchEvent\(new KeyboardEvent\("keyup",\{code:"KeyF"\}\)\)\}/);
});


test("ability coverage exposes exact counts and a zero-safe percentage", () => {
  const coverage = getAdventureWorldAbilityCoverage(ROSTER);
  assert.equal(coverage.implementedCount, coverage.implemented.length);
  assert.equal(coverage.pendingCount, coverage.pending.length);
  assert.equal(coverage.coverage, coverage.total ? coverage.implementedCount / coverage.total : 0);
  assert.deepEqual(getAdventureWorldAbilityCoverage([]), {
    total: 0, implemented: [], pending: [], implementedCount: 0, pendingCount: 0, coverage: 0,
  });
});

test("ability coverage deduplicates repeated roster IDs without inflating the completion percentage", () => {
  const coverage = getAdventureWorldAbilityCoverage([
    { id: "talpitrippa" }, { id: "talpitrippa" }, { id: "not-yet-authored" },
  ]);
  assert.equal(coverage.total, 2);
  assert.equal(coverage.implementedCount, 1);
  assert.equal(coverage.pendingCount, 1);
  assert.equal(coverage.coverage, 0.5);
});
