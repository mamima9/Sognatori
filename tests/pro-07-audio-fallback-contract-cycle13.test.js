import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("unknown biome receives a safe forest fallback without mutating defaults", () => {
  const fallback = getAdventureAudioScene("unmapped-biome");
  assert.equal(fallback.music, "lumequieto-forest");
  assert.equal(fallback.ambience, "forest-wind");
  fallback.musicGain = 0;
  assert.equal(getAdventureAudioScene("forest").musicGain, 0.72);
});