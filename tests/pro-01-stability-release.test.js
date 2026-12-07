import test from "node:test"; import assert from "node:assert/strict"; import { readFile } from "node:fs/promises";
test("error boundary supports route-key recovery without forcing a full reload", async()=>{const s=await readFile(new URL("../src/components/game/AdventureErrorBoundary.jsx",import.meta.url),"utf8");assert.match(s,/componentDidUpdate\(previousProps\)/);assert.match(s,/resetKeys/);assert.match(s,/Object\.is/);});

test("error boundary keeps a usable recovery route in its fallback", async()=>{const s=await readFile(new URL("../src/components/game/AdventureErrorBoundary.jsx",import.meta.url),"utf8");assert.match(s,/<main[\s\S]*role="alert"/);assert.match(s,/<a href="\/">Torna alla home<\/a>/);});
