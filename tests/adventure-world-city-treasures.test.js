import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createAdventureWorldSessionClient } from "../src/lib/adventureWorldSession.js";

const SESSION_ID = "123e4567-e89b-42d3-a456-426614174000";

function makeClient() {
  const calls = [];
  const supabase = {
    rpc: async (name, args) => { calls.push({ name, args }); return { data: { ok: true }, error: null }; },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel: async () => {},
  };
  return { client: createAdventureWorldSessionClient(supabase), calls };
}

test("faction treasure client only accepts the matching authored city chest", async () => {
  const { client, calls } = makeClient();
  await client.claimCityTreasure(SESSION_ID, { cityId: "demone", treasureId: "demone-city-chest" });
  assert.deepEqual(calls, [{
    name: "adventure_world_claim_city_treasure",
    args: { p_session_id: SESSION_ID, p_city_id: "demone", p_treasure_id: "demone-city-chest" },
  }]);
  for (const [cityId, material] of [["arabnite","arabnite-city-chest"],["amargenta","amargenta-city-chest"]]) {
    await client.claimCityTreasure(SESSION_ID, { cityId, treasureId: material });
  }
  assert.equal(calls.length, 3);
  assert.throws(() => client.claimCityTreasure(SESSION_ID, { cityId: "lumequieto", treasureId: "lumequieto-city-chest" }), /Città senza scrigni/);
  assert.throws(() => client.claimCityTreasure(SESSION_ID, { cityId: "demone", treasureId: "other-chest" }), /Scrigno di città non valido/);
});

test("city treasure migration is additive, membership-checked and idempotent", async () => {
  const sql = await readFile(new URL("../supabase/migrations/202612030001_adventure_world_city_treasures.sql", import.meta.url), "utf8");
  const reconciliation = await readFile(new URL("../supabase/migrations/202612050001_reconcile_adventure_world_progression.sql", import.meta.url), "utf8");
  assert.match(sql, /for update/i);
  assert.match(sql, /NOT_A_SESSION_MEMBER/);
  assert.match(sql, /already_claimed/);
  assert.match(sql, /v_claimed \? p_treasure_id/);
  assert.match(sql, /grant execute .* to authenticated/i);
  assert.doesNotMatch(sql, /delete from|truncate|drop table|update public\.(profiles|sognatore_cards)/i);
  assert.match(reconciliation, /public\.adventure_world_claim_city_treasure/);
  for (const cityId of ["arabnite","amargenta"]) assert.ok(reconciliation.includes("'"+cityId+"'"));
  const removal = await readFile(new URL("../supabase/migrations/202612070001_remove_lumequieto_city.sql", import.meta.url), "utf8");
  assert.match(removal, /adventure_world_claim_city_treasure/);
  assert.match(removal, /when 'arabnite' then 'Caramelle' when 'amargenta' then 'Chicchi'/);
  assert.doesNotMatch(removal, /array\[[^\]]*'lumequieto'/);
  for (const material of ["Lanterne","Caramelle","Chicchi"]) assert.ok(reconciliation.includes("'"+material+"'"));
});

test("only the faction-city chest carries a claimable city identity", async () => {
  const scene = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  assert.match(scene, /addChest\(id,name,x,z,dialogue,metadata=\{\}\)/);
  assert.match(scene, /cityId:activeCity\.id/);
  assert.match(page, /event\.type==="treasure"&&event\.cityId===activeCityId/);
  assert.match(page, /claimCityTreasure\(sessionId/);
});
