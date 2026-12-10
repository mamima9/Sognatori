import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(new URL("../supabase/migrations/202612080002_adventure_world_exclude_arabnite_from_faction_trials.sql", import.meta.url), "utf8");
const session = readFileSync(new URL("../src/lib/adventureWorldSession.js", import.meta.url), "utf8");
const cities = readFileSync(new URL("../src/lib/adventureWorldCities.js", import.meta.url), "utf8");
const campaignData = readFileSync(new URL("../src/lib/adventureCampaignData.js", import.meta.url), "utf8");
const campaign = readFileSync(new URL("../src/components/game/AdventureCampaign.jsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");

test("the faction trial catalog has exactly twelve trials and excludes Arabnite", () => {
  const block = campaignData.match(/export const ADVENTURE_CITIES = \[([\s\S]*?)\n\];/);
  assert.ok(block);
  const ids = [...block[1].matchAll(/id:"([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, 12);
  assert.ok(!ids.includes("arabnite"));
  assert.ok(ids.includes("amargenta"));
  assert.match(campaign, /completedCount >= 12/);
  assert.match(campaign, /validFactionTrialIds\.has\(id\)/);
  assert.match(campaign, /save\.factionGems \|\| \[\]/);
});

test("Arabnite stays a playable district but is not a valid Trust Gem leader", () => {
  assert.match(cities, /"arabnite"/);
  assert.match(session, /"salato", "amargenta"/);
  assert.doesNotMatch(session, /"salato", "arabnite", "amargenta"/);
  assert.match(migration, /p_city_id<>'arabnite'/);
  assert.match(migration, /p_city_id<>'arabnite' and not \(p_city_id=any\(v_order\)\)/);
  assert.match(migration, /INVALID_TRUST_GEM/);
  assert.match(migration, /INVALID_AVVENTURA_DISTRICT/);
});

test("Trust Gem progression is twelve sequential faction trials, with Arabnite always visitable", () => {
  const expectedOrder = "array['demone','natura','nuvola','robot','umano','luce','dolce','marino','orso','mago','salato','amargenta']";
  assert.equal((migration.match(new RegExp(expectedOrder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length, 2);
  assert.match(migration, /if p_city_id<>'arabnite' then/);
  assert.match(migration, /DISTRICT_LOCKED_BY_TRUST_GEM/);
  assert.match(migration, /revoke all on function public\.adventure_world_record_trust_gem/);
  assert.match(migration, /grant execute on function public\.adventure_world_set_city\(uuid,text\) to authenticated/);
});

test("Trust Gem progression is presented once as Pokemon-style faction medals in the Adventure menu", () => {
  assert.match(campaign, /export function FactionMedal/);
  assert.match(campaign, /case "Demone"/);
  assert.match(campaign, /case "Robot"/);
  assert.match(campaign, /case "Natura"/);
  assert.match(route, /import AdventureCampaign, \{ FactionMedal \}/);
  assert.match(route, /MEDAGLIE DELLA FIDUCIA/);
  assert.match(route, /trustGemRecords\.map/);
  assert.match(route, /<FactionMedal faction=\{gem\.faction\}/);
  assert.match(route, /CONQUISTATA/);
  assert.match(route, /DA CONQUISTARE/);
  assert.doesNotMatch(campaign, /function FactionTrustGem|Gemme di Fiducia/);
});


test("Arabnite is the default starting district and every other portal requires its matching Trust Gem", () => {
  const migration = readFileSync(new URL("../supabase/migrations/202612100004_adventure_world_start_arabnite_and_require_matching_trust_gems.sql", import.meta.url), "utf8");
  assert.match(cities, /\? cityId\s*:\s*"arabnite"/);
  assert.match(route, /Arabnite è il punto di partenza/);
  assert.match(route, /ACCESSO NEGATO — Non hai ottenuto abbastanza fiducia\./);
  assert.match(migration, /'city_id', 'arabnite'/);
  assert.match(migration, /'zone', 'Bazar delle Caramelle'/);
  assert.match(migration, /if p_city_id <> 'arabnite' then/);
  assert.match(migration, /if not \(v_defeated \? p_city_id\) then/);
  assert.match(migration, /DISTRICT_LOCKED_BY_TRUST_GEM/);
  assert.match(migration, /if p_city_id = 'amargenta' then/);
});
