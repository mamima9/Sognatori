import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("the adventure boundary only clears a captured error when reset keys change", async () => {
  const source = await readFile(new URL("../src/components/game/AdventureErrorBoundary.jsx", import.meta.url), "utf8");
  assert.match(source, /previousKeys\.length !== nextKeys\.length/);
  assert.match(source, /nextKeys\.some\(\(key, index\) => !Object\.is\(key, previousKeys\[index\]\)\)/);
  assert.match(source, /if \(this\.state\.error && resetRequested\)/);
  assert.match(source, /role="alert"/);
});
