import test from "node:test"; import assert from "node:assert/strict"; import { getSognatoreRigProfile } from "../src/lib/adventureSognatoreRig.js";
test("signature Sognatori expose whether a dedicated silhouette is present",()=>{assert.equal(getSognatoreRigProfile({id:"talpitrippa",nome:"Talpitrippa",tipo:"Natura"}).hasSignatureGeometry,true);assert.equal(getSognatoreRigProfile({id:"unknown",nome:"Unknown",tipo:"Umano"}).hasSignatureGeometry,false);});

test("procedural signature rigs are never mislabeled as sculpted GLB assets",()=>{const profile=getSognatoreRigProfile({id:"talpitrippa",nome:"Talpitrippa",tipo:"Natura"});assert.equal(profile.assetStatus,"procedural-rig");assert.equal(profile.special,"mole");});
