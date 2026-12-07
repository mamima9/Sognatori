import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("fallback scene snapshots are frozen and independent of later requests", () => {
  const first = getAdventureAudioScene("missing-biome");
  const second = getAdventureAudioScene("missing-biome");
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(second));
  assert.notEqual(first, second);
  assert.deepEqual(first, second);
});