import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");

test("overworld HUD no longer shows the room code, exit action or city selector", () => {
  const playScreen = route.slice(route.indexOf('if (isPlaying) {'), route.indexOf('return (\n    <main style={{ minHeight: "100dvh"', route.indexOf('if (isPlaying) {')));
  assert.ok(playScreen.length > 0);
  assert.doesNotMatch(playScreen, /adventure-room-code|adventure-exit|adventure-city-select|Cambia città per tutto il gruppo/);
  assert.doesNotMatch(playScreen, /session\.room_code/);
  assert.doesNotMatch(playScreen, />ESCI</);
});

test("adventure menu contains consultable quests, materials and field kits without district seals", () => {
  assert.match(route, /menuContent=\{adventureMenuContent\}/);
  assert.match(route, /INCARICHI E PROGRESSI/);
  assert.match(route, /MATERIALI DI FAZIONE/);
  assert.match(route, /KIT DA CAMPO/);
  assert.doesNotMatch(route, /SIGILLI DEI DISTRETTI|REGISTRO DEI 13 SIGILLI|city_activity_claims/);
  assert.match(route, /ADVENTURE_WORLD_CITY_OPTIONS\.map\(city=>/);
});

test("city travel is available from the menu only to the host", () => {
  assert.match(route, /CAMBIA DISTRETTO/);
  assert.match(route, /Cambia distretto dal menu Avventura/);
  assert.match(route, /isHost\s*\?/);
  assert.match(route, /worldSession\.setCity\(sessionId, nextCityId\)/);
  assert.match(route, /hideExitMenuAction/);
  assert.match(campaign, /hideExitMenuAction = false/);
  assert.match(campaign, /!hideExitMenuAction && <button/);
});

test("leaving the shared session remains available inside the menu, not the overworld HUD", () => {
  assert.match(route, /ABBANDONA SESSIONE/);
  assert.match(route, /onClick=\{leaveSession\}/);
  assert.match(route, /hideExitMenuAction/);
});
