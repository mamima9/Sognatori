import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureAudioScene } from "../src/lib/adventureAudioScene.js";

test("unknown biome receives an isolated forest fallback scene", () => {
  const first = getAdventureAudioScene("unknown-biome");
  first.musicGain = 0;
  const second = getAdventureAudioScene("unknown-biome");
  assert.equal(second.musicGain, 0.72);
  assert.equal(second.music, "lumequieto-forest");
});
