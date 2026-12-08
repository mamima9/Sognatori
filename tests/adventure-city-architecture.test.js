import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("city houses have faction-specific 3D architecture for every city biome family", () => {
  for (const biome of ["cloud", "circuit", "lava", "forest", "coffee", "ocean", "desert", "candy", "sun", "mountain", "crystal", "arcane", "prairie"]) {
    assert.ok(world.includes('city?.biome==="' + biome + '"') || world.includes('city?.biome==="' + biome + '"||'), "missing architecture branch for " + biome);
  }
  for (const authoredFeature of [
    "elevated terraces", "exposed power rails", "basalt buttresses",
    "timber framing", "maritime timber porch", "domed roof",
    "confectionery shopfront", "mirrored sun panels",
    "stone buttresses", "rune arch", "welcoming guild-house frontage",
  ]) {
    assert.ok(world.includes(authoredFeature), "missing architectural feature: " + authoredFeature);
  }
});

test("architectural detail preserves the existing walkable house interaction and collision footprint", () => {
  assert.match(world, /interactables\.push\(\{type:"house"/);
  assert.match(world, /getAdventureHouseCollisionFootprints\(x,z\)/);
  assert.match(world, /wallSection\(1\.2,3,\.2,x-1\.4/);
  assert.match(world, /door\.rotation\.y=0/);
  assert.match(world, /skipAutoWorldCollision/);
  assert.doesNotMatch(world, /new THREE\.BoxGeometry\(4,3,4\),wall/);
  assert.match(world, /const front=z\+2\.18/);
});

test("city squares have connected house paths, street lighting, seating and planted public space", () => {
  assert.match(world, /I percorsi piatti sono stati rimossi/);
  assert.doesNotMatch(world, /const addPath=/);
  assert.match(world, /houseSpots\.forEach\(\(\[x,z\]\)=>\{const doorApproach=getAdventureHouseDoorApproach\(x,z\);addPath\(0,-15,doorApproach\.x,doorApproach\.z,2\.1\);\}\)/);
  assert.match(world, /const addStreetLamp=\(x,z\)=>/);
  assert.match(world, /for\(let i=0;i<8;i\+\+\)\{const angle=Math\.PI\*2\*i\/8;addStreetLamp/);
  assert.match(world, /const addBench=\(x,z,rotation=0\)=>/);
  assert.match(world, /ADVENTURE_CITY_BENCH_SPOTS\.forEach/);
  assert.match(world, /const addPlanter=\(x,z\)=>/);
  assert.match(world, /ADVENTURE_CITY_PLANTER_SPOTS\.forEach/);
  assert.match(world, /colliders\.push\(\{x,z,r:\.95\}\)/);
});

test("city market specials render usable stalls with counters, awnings and displayed goods", () => {
  assert.match(world, /else if\(type==="stall"\)/);
  assert.match(world, /real walk-up market stall/);
  assert.match(world, /striped canopy/);
  assert.match(world, /for\(let stock=0;stock<3;stock\+\+\)/);
  assert.match(world, /type==="stall"/);
});
