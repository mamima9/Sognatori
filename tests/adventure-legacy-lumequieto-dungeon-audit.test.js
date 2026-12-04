import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const legacy = readFileSync(new URL("../src/pages/CooperativeCity14.jsx", import.meta.url), "utf8");
const scene = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const unified = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const audit = readFileSync(new URL("../docs/AVVENTURA_3D_RESTORATION_AUDIT.md", import.meta.url), "utf8");

test("legacy Lumequieto chapter chain remains an explicit restoration source", () => {
  for (const chapter of ["Piazza delle Lanterne", "Bosco dei Sussurri", "Archivio Sommerso", "Sala del Sigillo"]) {
    assert.ok(legacy.includes(chapter), "missing legacy chapter: " + chapter);
    assert.ok(audit.includes(chapter), "chapter absent from restoration audit: " + chapter);
  }
  assert.match(legacy, /puzzle\[0\].*<2/);
  assert.match(legacy, /puzzle\[1\].*<2/);
  assert.match(legacy, /puzzle\[2\].*<2/);
  assert.match(legacy, /flags\["world:portal:0"\]/);
  assert.match(legacy, /flags\["world:portal:1"\]/);
  assert.match(legacy, /flags\["world:portal:2"\]/);
});

test("legacy forest treasure and final boss rewards are recorded without local-save reuse", () => {
  assert.match(legacy, /setGold\(g=>g\+20\)/);
  assert.match(legacy, /Pozione del Bosco/);
  assert.match(legacy, /hp:Math\.min\(HP,p\.hp\+4\)/);
  assert.match(legacy, /enemy\.hp<=enemy\.max\*\.5/);
  assert.match(legacy, /Reliquia di Lumequieto/);
  assert.match(legacy, /setGold\(g=>g\+100\)/);
  assert.match(audit, /20 monete, una Pozione del Bosco e 4 HP/);
  assert.match(audit, /seconda fase al 50% degli HP/);
});

test("3D scenery is not mistaken for a connected playable dungeon chain", () => {
  assert.match(scene, /Bosco dei Sussurri/);
  assert.match(scene, /Archivista delle Rune/);
  assert.match(scene, /Custode del Sigillo/);
  assert.match(unified, /stage=\{Number\(session\?\.world_state\?\.progression\?\.lumequieto_dungeon\?\.stage\)\|\|0\}/);
  assert.match(unified, /advanceLumequietoStage/);
  assert.match(scene, /targetStage:stage\+1/);
  assert.match(audit, /non equivale ancora alla catena completa/);
  assert.match(audit, /Requisiti Piazza → Bosco \\| PARZIALE/);\n  assert.match(audit, /Requisiti Bosco → Archivio \\| PARZIALE/);
});


test("legacy Lumequieto gate requirements and chapter rewards remain recoverable", () => {
  assert.match(legacy, /stage===0&&\(!flags\.clue\|\|\(puzzle\[0\]\|\|0\)<2\|\|\(rooms\[0\]\|\|0\)<1\|\|!flags\["world:portal:0"\]\)/);
  assert.match(legacy, /stage===1&&\(!flags\.forest\|\|\(puzzle\[1\]\|\|0\)<2\|\|enemy\?\.hp>0\|\|!flags\["world:portal:1"\]\)/);
  assert.match(legacy, /stage===2&&\(!flags\.archive\|\|\(puzzle\[2\]\|\|0\)<2\|\|enemy\?\.hp>0\|\|!flags\["world:portal:2"\]\)/);
  assert.match(legacy, /setGold\(g=>g\+\(isArchive\?30:20\)\)/);
  assert.match(legacy, /Frammento delle Rune/);
  assert.match(legacy, /setPs\(v=>v\.map\(p=>\(\{\.\.\.p,hp:Math\.min\(HP,p\.hp\+4\)\}\)\)\)/);
  assert.match(legacy, /70\+n\*15/);
  assert.match(legacy, /setGold\(g=>g\+100\)/);
  assert.match(legacy, /xpGain\(100\)/);
  assert.match(audit, /Requisiti authored Lumequieto recuperati dal legacy/);
  assert.match(audit, /Frammento delle Rune/);
});
