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
  assert.match(route, /ADVENTURE_WORLD_TRUST_GEM_ORDER\.map/);
  assert.match(route, /MEDAGLIE DELLA FIDUCIA/);
  assert.match(route, /FactionMedal/);
  assert.doesNotMatch(campaign, /Gemme di Fiducia|FactionTrustGem/);
  assert.match(route, /obtainedTrustGemCount\/12/);
  assert.match(route, /CONQUISTATA/);
  assert.match(route, /DA CONQUISTARE/);
});

test("district changes are removed from the menu and remain portal-only", () => {
  assert.doesNotMatch(route, /CAMBIA DISTRETTO|Cambia distretto dal menu Avventura|changeCity\(/);
  assert.match(route, /worldSession\.setCity\(sessionId,event\.targetCityId\)/);
  assert.match(campaign, /hideExitMenuAction = false/);
  assert.match(campaign, /!hideExitMenuAction && <button/);
});

test("home navigation is available in the in-game menu and adventure landing page", () => {
  assert.match(campaign, /TORNA ALLA HOME/);
  assert.match(campaign, /window\.location\.assign\("\/"\)/);
  assert.match(route, /TORNA ALLA HOME/);
  assert.match(route, /href="\/"|href="\/"|href="\/"/);
});

test("leaving the shared session is the penultimate menu action before restarting the campaign", () => {
  assert.match(route, /onAbandonSession=\{leaveSession\}/);
  assert.match(route, /hideExitMenuAction/);
  assert.match(campaign, /onAbandonSession/);
  const abandonIndex = campaign.indexOf("ABBANDONA SESSIONE");
  const restartIndex = campaign.indexOf("RICOMINCIA DA ZERO");
  assert.ok(abandonIndex >= 0, "the menu must expose the abandon-session action");
  assert.ok(restartIndex > abandonIndex, "restart must be the final action after abandon-session");
});
