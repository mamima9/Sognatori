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

test("lets the player escape an overlap instead of becoming trapped beside a Sognatore", () => {
  const sognatore = [{ x: 0, z: 0, r: 1.05 }];
  const escaped = resolveAdventureWorldMovement(0.9, 0, 0.8, 0, sognatore, { radius: 0.45 });
  assert.ok(escaped.x > 0.9);
  assert.ok(escaped.x > 1.5 && escaped.x <= 1.7);
  const pushedIn = resolveAdventureWorldMovement(0.9, 0, -0.5, 0, sognatore, { radius: 0.45 });
  assert.equal(pushedIn.x, 0.9);
});

test("keeps the player inside world bounds", () => {
  assert.deepEqual(
    resolveAdventureWorldMovement(0, 0, 100, -100, [], { minX: -18, maxX: 18, minZ: -30, maxZ: 5 }),
    { x: 18, z: -30 }
  );
});
