import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureInteriorMovement } from "../src/lib/adventureInteriorNavigation.js";

test("interior movement recovers a finite out-of-bounds spawn", () => {
  const result = resolveAdventureInteriorMovement(99, -99, 0, 0);
  assert.deepEqual(result, { x: 4.8, z: -4.5 });
});
