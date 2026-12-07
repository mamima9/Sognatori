import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("audio scene snapshots are immutable and cannot corrupt later city transitions", () => {
  const first = getAdventureAudioScene("forest");
  assert.ok(Object.isFrozen(first));
  assert.throws(() => { first.musicGain = 0; }, TypeError);
  assert.equal(getAdventureAudioScene("forest").musicGain, 0.72);
});
