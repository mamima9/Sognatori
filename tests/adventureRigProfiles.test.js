import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";
test("Talpitrippa keeps a dedicated mole silhouette profile",()=>{const p=getSognatoreRigProfile({id:"talpitrippa",nome:"Talpitrippa",tipo:"Natura"});assert.equal(p.special,"mole");assert.equal(p.appendage,"mole");assert.equal(p.color,"#9a8064");assert.ok(p.torso.every(Number.isFinite));});
test("signature profiles remain deterministic",()=>{const c={id:"moci-moci",nome:"Moci-Moci",tipo:"Dolce"};assert.deepEqual(getSognatoreRigProfile(c),getSognatoreRigProfile(c));});

test("known signature profiles are marked explicitly instead of inheriting only faction defaults", () => {
  for (const id of ["talpitrippa", "moci-moci"]) {
    const profile = getSognatoreRigProfile({ id, nome: id, tipo: "Natura" });
    assert.equal(profile.hasSignatureGeometry, true);
    assert.ok(profile.appendage && profile.body);
  }
  const generic = getSognatoreRigProfile({ id: "unknown-roster-entry", nome: "Unknown", tipo: "Natura" });
  assert.equal(generic.hasSignatureGeometry, false);
});
