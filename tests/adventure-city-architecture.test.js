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
  assert.match(world, /colliders\.push\(\{x,z,r:2\.8\}\)/);
  assert.match(world, /climbableSurfaces\.push\(\{x,z,r:3\.2,height:4\.8\}\)/);
  assert.match(world, /const front=z\+2\.18/);
});

test("city squares have connected house paths, street lighting, seating and planted public space", () => {
  assert.match(world, /const addPath=\(x1,z1,x2,z2,width=2\.25\)=>/);
  assert.match(world, /houseSpots\.forEach\(\(\[x,z\]\)=>addPath\(0,-15,x,z,2\.1\)\)/);
  assert.match(world, /const addStreetLamp=\(x,z\)=>/);
  assert.match(world, /for\(let i=0;i<8;i\+\+\)\{const angle=Math\.PI\*2\*i\/8;addStreetLamp/);
  assert.match(world, /const addBench=\(x,z,rotation=0\)=>/);
  assert.match(world, /addBench\(-7\.2,-15,Math\.PI\/2\)/);
  assert.match(world, /const addPlanter=\(x,z\)=>/);
  assert.match(world, /addPlanter\(x,z\)\)/);
  assert.match(world, /colliders\.push\(\{x,z,r:\.95\}\)/);
});

test("city market specials render usable stalls with counters, awnings and displayed goods", () => {
  assert.match(world, /else if\(type==="stall"\)/);
  assert.match(world, /real walk-up market stall/);
  assert.match(world, /striped canopy/);
  assert.match(world, /for\(let stock=0;stock<3;stock\+\+\)/);
  assert.match(world, /type==="stall"/);
});
