import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision solver rejects pathological sweeps before unbounded per-frame work", () => {
  const start = { x: 1, z: 2 };
  assert.deepEqual(resolveAdventureWorldMovement(start.x, start.z, 1e9, 0, []), start);
});
