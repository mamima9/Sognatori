import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

const playerPath = new URL("../src/components/game/GlobalMusicPlayer.jsx", import.meta.url);
const audioRoot = resolve(new URL("../public/audio/", import.meta.url).pathname);

test("every soundtrack referenced by the global player exists as a non-empty public audio asset", async () => {
  const source = await readFile(playerPath, "utf8");
  const urls = [...source.matchAll(/["'](\/audio\/[^"']+\.(?:mp3|ogg|wav|m4a))["']/gi)]
    .map((match) => match[1]);
  const uniqueUrls = [...new Set(urls)];

  assert.ok(uniqueUrls.length >= 15, "the soundtrack catalog should retain its original music library");
  for (const url of uniqueUrls) {
    const filePath = resolve(audioRoot, url.slice("/audio/".length));
    const file = await stat(filePath).catch(() => null);
    assert.ok(file?.isFile() && file.size > 1024, `Missing or empty soundtrack asset: ${url}`);
  }
});

test("city soundtrack definitions keep stable unique city identifiers", async () => {
  const source = await readFile(playerPath, "utf8");
  const adventureSection = source.match(/const ADVENTURE_TRACKS = \[([\s\S]*?)\n\];/);
  assert.ok(adventureSection, "adventure soundtrack catalog is present");
  const cityIds = [...adventureSection[1].matchAll(/cityId:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.ok(cityIds.length >= 11, "the original city soundtrack coverage is retained");
  assert.equal(new Set(cityIds).size, cityIds.length, "each city soundtrack entry must have a unique cityId");
});

test("global music player defers full audio downloads until playback is requested", async () => {
  const source = await readFile(playerPath, "utf8");
  assert.match(source, /sharedMusicAudio\.preload\s*=\s*"metadata"/);
  assert.match(source, /audio\.play\(\)/);
  assert.match(source, /audio\.load\(\)/);
});

test("failed soundtrack loads clear the visible playing state", async () => {
  const source = await readFile(playerPath, "utf8");
  assert.match(source, /audio\.onerror\s*=\s*\(\)\s*=>\s*\{/);
  assert.match(source, /playingRef\.current\s*=\s*false;\s*setPlaying\(false\)/);
  assert.match(source, /if\s*\(audio\.onerror\)\s*audio\.onerror\s*=\s*null/);
});

test("Ferrovia, Zannaforte and Zuccherìa use the requested Verdelume soundtrack replacements", async () => {
  const source = await readFile(playerPath, "utf8");
  const section = source.match(/const ADVENTURE_TRACKS = \[([\s\S]*?)\n\];/);
  assert.ok(section, "adventure soundtrack catalog is present");
  const tracks = section[1];
  assert.match(tracks, /cityId: "robot", city: "Ferrovia", name: "Verdelume Nord", url: "\/audio\/Lantern Deer\.mp3"/);
  assert.match(tracks, /cityId: "orso", city: "Zannaforte", name: "Verdelume Sud", url: "\/audio\/Lantern Deer \(1\)\.mp3"/);
  assert.match(tracks, /cityId: "dolce", city: "Zuccherìa", name: "Verdelume Sud", url: "\/audio\/Lantern Deer \(1\)\.mp3"/);
});


test("Crocevia uses the requested Verdelume Sud replacement instead of the retired tracks", async () => {
 const source = await readFile(playerPath, "utf8");
 const section = source.match(/const ADVENTURE_TRACKS = \[([\s\S]*?)\n\];/);
 assert.ok(section);
 assert.match(section[1], /cityId: "umano", city: "Crocevia", name: "Verdelume Sud", url: "\/audio\/Lantern Deer \(1\)\.mp3"/);
 assert.doesNotMatch(section[1], /city: "Crocevia", name: "Come gocce di tiglio"/);
});

test("directional city soundtrack resolver preserves the previous direction when input is absent", async () => {
  const source = await readFile(playerPath, "utf8");
  assert.match(source, /export function getAdventureCityTrackUrl\(requestedDirection, previousDirection, cityTrack\)/);
  assert.match(source, /requestedDirection === "south" \|\| requestedDirection === "north"/);
  assert.match(source, /return direction === "south" \? \(cityTrack\.southUrl \|\| cityTrack\.url\) : \(cityTrack\.northUrl \|\| cityTrack\.url\)/);
});
