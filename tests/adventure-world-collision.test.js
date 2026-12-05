import assert from "node:assert/strict";
import test from "node:test";
import { isAdventureWorldPositionBlocked, resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

const obstacles = [
  { x: 0, z: 0, r: 1.2 },
  { type: "rect", x: 5, z: 0, hw: 1.5, hd: 0.4 },
];

test("blocks a solid circular object before the avatar enters its footprint", () => {
  assert.equal(isAdventureWorldPositionBlocked(1.4, 0, obstacles, 0.45), true);
  const stopped = resolveAdventureWorldMovement(2, 0, -1, 0, obstacles, { radius: 0.45 });
  assert.ok(stopped.x >= 1.65 && stopped.x < 1.8);
  assert.equal(stopped.z, 0);
});

test("blocks rectangular walls and permits sliding along them", () => {
  const stopped = resolveAdventureWorldMovement(2.5, 0, 3, 0, obstacles, { radius: 0.45 });
  assert.ok(stopped.x < 3.1);
  const slid = resolveAdventureWorldMovement(2.5, 1, 3, -0.5, obstacles, { radius: 0.45 });
  assert.ok(slid.z < 1);
});

test("substeps prevent a fast dash from tunnelling through a collider", () => {
  const result = resolveAdventureWorldMovement(-4, 0, 8, 0, obstacles, { radius: 0.45, step: 0.08 });
  assert.ok(result.x < 1.7);
});

test("keeps the player inside world bounds", () => {
  assert.deepEqual(
    resolveAdventureWorldMovement(0, 0, 100, -100, [], { minX: -18, maxX: 18, minZ: -30, maxZ: 5 }),
    { x: 18, z: -30 }
  );
});

test("ignores malformed colliders and sanitizes invalid movement samples", () => {
  assert.equal(isAdventureWorldPositionBlocked(0, 0, [{ x: NaN, z: 0, r: 4 }]), false);
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, NaN, Infinity), { x: 2, z: 3 });
  assert.deepEqual(resolveAdventureWorldMovement(NaN, NaN, 1, 1), { x: 0, z: 0 });
});

test("clamps malformed collider dimensions to safe non-negative values", () => {
  assert.equal(isAdventureWorldPositionBlocked(0, 0, [{ type: "rect", x: 0, z: 0, hw: -5, hd: -5 }]), false);
  assert.equal(isAdventureWorldPositionBlocked(0, 0, [{ x: 0, z: 0, r: -5 }]), false);
});
