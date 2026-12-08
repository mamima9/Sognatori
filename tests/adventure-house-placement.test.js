import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  ADVENTURE_CITY_BENCH_SPOTS,
  ADVENTURE_CITY_HOUSE_LAYOUTS,
  ADVENTURE_CITY_PLANTER_SPOTS,
  findSafeAdventureSognatoreSpawn,
  getAdventureCityHouseLayout,
  getAdventureHouseCollisionFootprints,
  getAdventureHouseDoorApproach,
} from "../src/lib/adventureHousePlacement.js";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";
import { isAdventureWorldPositionBlocked } from "../src/lib/adventureWorldCollision.js";

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function pointToSegmentDistance(point, start, end) {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dz) / lengthSquared));
  return Math.hypot(point[0] - (start[0] + t * dx), point[1] - (start[1] + t * dz));
}

test("all listed city destinations and the Lumequieto starter have six separated house positions", () => {
  assert.equal(Object.keys(ADVENTURE_CITY_HOUSE_LAYOUTS).length, 13);
  assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length, 13);
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) {
    const houses = getAdventureCityHouseLayout(city.biome);
    assert.equal(houses.length, 6, city.id + " must keep six houses");
    for (let left = 0; left < houses.length; left += 1) {
      for (let right = left + 1; right < houses.length; right += 1) {
        assert.ok(distance(houses[left], houses[right]) >= 10.5,
          city.id + " houses " + (left + 1) + " and " + (right + 1) + " are too close");
      }
    }
  }
  assert.equal(getAdventureCityHouseLayout("forest").length, 6, "Lumequieto starter must keep six houses");
});

test("house entrances remain closed with solid door and side-wall collision", () => {
  const walls = getAdventureHouseCollisionFootprints(0, 0);
  assert.equal(walls.length, 6);
  assert.equal(isAdventureWorldPositionBlocked(0, 1.9, walls, 0.45), true,
    "the closed front door must block entry into the house");
  assert.equal(isAdventureWorldPositionBlocked(0, 2.85, walls, 0.45), false,
    "the outside door approach must remain walkable");
  assert.equal(isAdventureWorldPositionBlocked(1.4, 1.9, walls, 0.45), true,
    "the front wall must block beside the doorway");
  assert.equal(isAdventureWorldPositionBlocked(1.9, 0, walls, 0.45), true,
    "the side wall must block");
  assert.equal(isAdventureWorldPositionBlocked(0, -1.9, walls, 0.45), true,
    "the rear wall must block");
  assert.deepEqual(getAdventureHouseDoorApproach(2, 4), { x: 2, z: 6.85 });
});

test("residential paths and fixed props keep clearance from every house", () => {
  assert.equal(ADVENTURE_CITY_BENCH_SPOTS.length, 4);
  assert.equal(ADVENTURE_CITY_PLANTER_SPOTS.length, 4);
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) {
    const houses = getAdventureCityHouseLayout(city.biome);
    for (const house of houses) {
      for (const bench of ADVENTURE_CITY_BENCH_SPOTS) {
        assert.ok(distance(house, bench) >= 10.5, city.id + " bench overlaps a house approach");
      }
      for (const planter of ADVENTURE_CITY_PLANTER_SPOTS) {
        assert.ok(distance(house, planter) >= 7, city.id + " planter is too close to a house");
        const door = getAdventureHouseDoorApproach(house[0], house[1]);
        assert.ok(pointToSegmentDistance(planter, [0, -15], [door.x, door.z]) >= 2.2,
          city.id + " planter blocks a residential path");
      }
    }
  }
});

test("wild Sognatore placement deterministically avoids houses and static objects", () => {
  const blockers = [
    { x: 0, z: 0, r: 4.2 },
    { type: "rect", x: 7, z: 0, hw: 1.2, hd: 2.1 },
  ];
  const options = { radius: 2, minX: -12, maxX: 12, minZ: -12, maxZ: 12, maxSearchRadius: 16 };
  const first = findSafeAdventureSognatoreSpawn({ x: 0, z: 0 }, blockers, options);
  const repeated = findSafeAdventureSognatoreSpawn({ x: 0, z: 0 }, blockers, options);
  assert.ok(first);
  assert.deepEqual(first, repeated, "placement must be stable across reloads");
  assert.equal(isAdventureWorldPositionBlocked(first.x, first.z, blockers, options.radius), false);
  const second = findSafeAdventureSognatoreSpawn(
    { x: 0, z: 0 },
    blockers.concat({ x: first.x, z: first.z, r: 3 }),
    options,
  );
  assert.ok(second);
  assert.ok(distance([first.x, first.z], [second.x, second.z]) >= 5,
    "two wild Sognatori must reserve separate roaming areas");
  assert.ok(Math.abs(first.x) <= 10 && Math.abs(first.z) <= 10);
});

test("the 3D renderer leaves doorways open and places wild Sognatori after static collision collection", () => {
  const renderer = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  const interior = readFileSync(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8");
  assert.match(renderer, /getAdventureHouseCollisionFootprints\(x,z\)/);
  assert.match(renderer, /skipAutoWorldCollision/);
  assert.match(renderer, /new THREE\.BoxGeometry\(1\.48,2\.1,\.14\)/);
  assert.match(renderer, /door\.position\.set\(x,1\.15,z\+2\.02\)/);
  assert.match(renderer, /door\.rotation\.y=0/);
  assert.match(renderer, /type:"house"/);
  assert.match(renderer, /getAdventureHouseDoorApproach\(x,z\)/);
  assert.match(renderer, /findSafeAdventureSognatoreSpawn\(preferred/);
  assert.ok(renderer.indexOf("pendingWildSognatori.forEach") > renderer.indexOf("scene.traverse((object)"));
  assert.match(renderer, /collider\.x=currentX/);
  assert.match(renderer, /collider\.z=currentZ/);
  assert.match(renderer, /npcSpawn=cityMode\?findSafeAdventureSognatoreSpawn/);
  assert.match(renderer, /collider:npcCollider/);
  assert.match(renderer, /sognatoreReservations\.push\(\{x:npcX/);
  assert.match(route, /event\.type === "house" && event\.house/);
  assert.match(route, /setHouseInterior\(event\.house\)/);
  assert.match(route, /AdventureHouseInterior/);
  assert.match(interior, /exitNear=p\.z>4\.05&&Math\.abs\(p\.x\)<1\.2/);
  assert.match(interior, /onExitRef\.current\?\.\(\)/);
});

test("closed house entry can only be triggered from directly outside the front door", () => {
  const renderer = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(renderer, /o\.type!==\"house\"\|\|\(o\.distance<1\.8&&avatar\.position\.z>o\.house\.y\+2\.35&&Math\.abs\(avatar\.position\.x-o\.house\.x\)<1\.2\)/);
});
