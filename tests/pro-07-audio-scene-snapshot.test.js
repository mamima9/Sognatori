import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("audio scene snapshots cannot corrupt later city transitions", () => {
  const first = getAdventureAudioScene("forest");
  first.musicGain = 0;
  assert.equal(getAdventureAudioScene("forest").musicGain, 0.72);
});
