import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("adventure error boundary clears a captured crash when resetKeys change", async () => {
  const source = await readFile(new URL("../src/components/game/AdventureErrorBoundary.jsx", import.meta.url), "utf8");
  assert.match(source, /componentDidUpdate\(previousProps\)/);
  assert.match(source, /previousProps\.resetKeys/);
  assert.match(source, /Object\.is\(key, previousKeys\[index\]\)/);
  assert.match(source, /if \(this\.state\.error && resetRequested\) this\.setState\(\{ error: null \}\)/);
});

test("error boundary retries the current route without changing the route destination", async () => {
  const source = await readFile(new URL("../src/components/game/AdventureErrorBoundary.jsx", import.meta.url), "utf8");
  assert.match(source, /handleRetry = \(\) => \{/);
  assert.match(source, /this\.setState\(\{ error: null \}\);\s*window\.location\.reload\(\);/);
  assert.match(source, /href="\/"[^>]*>Torna alla home/);
});
