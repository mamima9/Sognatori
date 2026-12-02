import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");

test("the preview alias and the 3D route render the same unified Avventura", () => {
  assert.ok(app.includes('<Route path="/avventuraprova" element={<UnifiedAvventura3D />} />'));
  assert.ok(app.includes('<Route path="/avventura-3d" element={<UnifiedAvventura3D />} />'));
});

test("the legacy Avventura route remains untouched until the replacement is released", () => {
  assert.ok(app.includes('<Route path="/avventura" element={<Avventura />} />'));
  assert.ok(app.includes('<Route path="/avventura-coop" element={<CooperativeCity14 />} />'));
});

test("authentication returns to the exact route opened by the player", () => {
  assert.ok(page.includes('const returnTo = `${location.pathname}${location.search}${location.hash}`;'));
  assert.ok(page.includes('href={`/login?returnTo=${encodeURIComponent(returnTo)}`}'));
});
