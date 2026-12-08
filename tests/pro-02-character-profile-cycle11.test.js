import test from "node:test";
import assert from "node:assert/strict";
import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";
test("signature characters retain authored silhouette profiles",()=>{const mole=getSognatoreRigProfile({id:"talpitrippa",nome:"Talpitrippa",tipo:"Natura"});const candy=getSognatoreRigProfile({id:"moci-moci",nome:"Moci Moci",tipo:"Dolce"});assert.equal(mole.special,"mole");assert.equal(mole.hasSignatureGeometry,true);assert.equal(mole.appendage,"mole");assert.equal(candy.special,"candy");assert.equal(candy.hasSignatureGeometry,true);assert.equal(candy.appendage,"candy");});
