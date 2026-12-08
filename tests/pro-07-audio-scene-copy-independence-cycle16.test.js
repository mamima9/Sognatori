import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("audio scene consumers receive independent mutable snapshots", () => {
  const first = getAdventureAudioScene("forest");
  const second = getAdventureAudioScene("forest");
  assert.notEqual(first, second);
  assert.equal(Object.isFrozen(first), false);
  first.musicGain = 0;
  assert.equal(second.musicGain, 0.72);
});
