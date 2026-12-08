import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("audio scene consumers receive isolated settings and valid gain ranges", () => {
  const first = getAdventureAudioScene("forest");
  const second = getAdventureAudioScene("forest");
  first.musicGain = 99;
  assert.notEqual(second.musicGain, 99);
  for (const biome of ["forest","lava","circuit","cloud","prairie","sun","candy","ocean","mountain","arcane","crystal","desert","coffee"]) {
    const scene = getAdventureAudioScene(biome);
    assert.ok(scene.music && scene.ambience);
    assert.ok(scene.musicGain >= 0 && scene.musicGain <= 1);
    assert.ok(scene.ambienceGain >= 0 && scene.ambienceGain <= 1);
  }
});