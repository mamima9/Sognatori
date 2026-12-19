import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

// Cache condivisa: la lobby può scaricare e analizzare i GLB prima della battaglia.
const gltfPromiseCache = new Map();
const loadGLTF = (url) => {
  if (!gltfPromiseCache.has(url)) {
    const promise = new GLTFLoader().loadAsync(url).catch((error) => {
      gltfPromiseCache.delete(url);
      throw error;
    });
    gltfPromiseCache.set(url, promise);
  }
  return gltfPromiseCache.get(url);
};

const ADVENTURE_GLB_MODELS = Object.freeze({
  // Tutti i 64 GLB ufficiali sono centralizzati qui (public/models e public/images).
  adlimago: "/models/adli.glb",
  cancucc: "/models/cancucc.glb",
  cillymbu: "/models/cillymbu.glb",
  cenere: "/models/cenere.glb",
  icepadel: "/models/icepadel.glb",
  pirimar: "/models/pirimar.glb",
  spinoff: "/models/spinoff.glb",
  toasty: "/models/Toasty.glb",
  shoboshi: "/models/shoboshi.glb",
  eriiro: "/models/eriiro.glb",
  elmas: "/models/elmas.glb",
  "ring-ape": "/models/ring-ape.glb",
  chino: "/models/chino.glb",
  ponte: "/models/ponte.glb",
  roccota: "/models/roccot%C3%A0.glb",
  slurpo: "/models/slurpo.glb",
  riwi: "/models/riwi.glb",
  torosucco: "/models/torosucco.glb",
  crunchypat: "/models/crunchpat.glb",
  talamos: "/models/talamos.glb",
  zibelle: "/models/zibelle.glb",
  pingcake: "/models/pingcake.glb",
  lattelo: "/models/lattelo.glb",
  muccanza: "/models/muccanza.glb",
  cardinero: "/models/cardinero.glb",
  "belligonghi-umami": "/models/belligonghi%20umami.glb",
  flame: "/models/flame.glb",
  cocconn: "/models/cocconn.glb",
  dodo: "/models/dodo.glb",
  pequeno: "/models/pequeno.glb",
  flypork: "/models/flypork.glb",
  patatos: "/models/Patatos.glb",
  tartadino: "/models/Tartadino.glb",
  "moci-moci": "/models/moci%20moci.glb",
  piocino: "/models/piocino.glb",
  talpitrippa: "/models/talpitrippa.glb",
  ripple: "/models/ripple.glb",
  cervio: "/models/cervio.glb",
  gunvallo: "/models/gunvallo.glb",
  rullino: "/models/model%20(5).glb",
  biglia: "/models/biglia.glb",
  brama: "/models/brama.glb",
  lumen: "/models/lumen.glb",
  ponce: "/models/ponce.glb",
  sanlegno: "/models/sanlegno.glb",
  trix: "/models/model%20(25).glb",
  vudele: "/models/vudele.glb",
  // Prima fascia del roster: i GLB storici sono conservati in /models o /images.
  eroe: "/models/eroe.glb",
  nuvobetta: "/models/nuvobetta.glb",
  scroccospell: "/models/scroccospell.glb",
  deb: "/models/deb.glb",
  aragostino: "/models/aragostino.glb",
  sparkly: "/models/sparkly.glb",
  nina: "/models/nina.glb",
  taomarco: "/models/taomarco.glb",
  riwupido: "/images/riwupido.glb",
  fourmori: "/images/fourmouri.glb",
  ginza: "/images/ginza.glb",
  dragociocco: "/images/dragociocco.glb",
  tinia: "/images/tinia.glb",
  uesditti: "/images/uesditti.glb",
  fierononno: "/images/fierononno.glb",
  long: "/images/long.glb",
  pepe: "/images/pepe.glb",
  // Alias mantenuti per eventuali personaggi con ID storico.
  "adli": "/models/adli.glb",
});

export function isAdventureGLBCharacter(characterId) {
  return Object.prototype.hasOwnProperty.call(ADVENTURE_GLB_MODELS, String(characterId || "").toLowerCase());
}

export async function preloadAdventureGLBModels(characterIds = []) {
  const uniqueUrls = [...new Set(characterIds.map((value) => ADVENTURE_GLB_MODELS[String(value || "").toLowerCase()]).filter(Boolean))];
  await Promise.allSettled(uniqueUrls.map(loadGLTF));
}

export async function loadAdventureGLBModel(characterId, { targetHeight = 2.15 } = {}) {
  const id = String(characterId || "").toLowerCase();
  const url = ADVENTURE_GLB_MODELS[id];
  if (!url) throw new Error("Modello GLB non configurato: " + id);

  const gltf = await loadGLTF(url);
  // Skeleton indipendente per ogni istanza; geometrie/materiali clonati
  // permettono di smontare una scena senza invalidare gli asset in cache.
  const asset = cloneSkinned(gltf.scene);
  asset.traverse((node) => {
    if (!node.isMesh) return;
    if (node.geometry) node.geometry = node.geometry.clone();
    if (Array.isArray(node.material)) node.material = node.material.map((material) => material?.clone?.() || material);
    else if (node.material) node.material = node.material.clone();
  });
  // Keep the animated asset inside a stable ground-level pivot. The pivot is
  // positioned by the world; the child owns the model-specific floor offset.
  const model = new THREE.Group();
  model.add(asset);
  asset.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(asset);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error("Il modello GLB " + id + " non ha dimensioni valide.");

  asset.scale.setScalar(targetHeight / size.y);
  asset.position.set(0, 0, 0);
  asset.updateMatrixWorld(true);
  const scaledBounds = new THREE.Box3().setFromObject(asset);
  const scaledCenter = scaledBounds.getCenter(new THREE.Vector3());
  asset.position.set(-scaledCenter.x, -scaledBounds.min.y + 0.015, -scaledCenter.z);
  asset.updateMatrixWorld(true);
  const floorOffset = asset.position.y;

  model.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    node.frustumCulled = true;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.filter(Boolean).forEach((material) => {
      if (material.map) material.map.colorSpace = THREE.SRGBColorSpace;
      material.needsUpdate = true;
    });
  });

  // Prefer authored GLB clips. When a model has no usable locomotion clip,
  // add a restrained procedural gait using its named bones.
  const clips = Array.isArray(gltf.animations) ? gltf.animations : [];
  const mixer = clips.length ? new THREE.AnimationMixer(asset) : null;
  const findClip = (patterns) => clips.find((clip) => patterns.some((pattern) => pattern.test(clip.name)));
  const idleClip = findClip([/idle/i, /stand/i, /breath/i]) || clips[0];
  const walkClip = findClip([/walk/i, /run/i, /move/i, /locomotion/i]);
  const actions = new Map();
  const getAction = (clip) => {
    if (!clip) return null;
    if (!actions.has(clip)) actions.set(clip, mixer.clipAction(clip));
    return actions.get(clip);
  };
  let activeAction = getAction(idleClip);
  let lastAnimationTime = null;
  if (activeAction) activeAction.play();

  const bones = [];
  asset.traverse((node) => {
    if (!node.isBone) return;
    const name = node.name.toLowerCase();
    let role = null;
    if (/left.*(leg|thigh|calf)|(leg|thigh|calf).*left|gamba.*sinistra/.test(name)) role = "leftLeg";
    else if (/right.*(leg|thigh|calf)|(leg|thigh|calf).*right|gamba.*destra/.test(name)) role = "rightLeg";
    else if (/left.*(arm|shoulder)|(arm|shoulder).*left/.test(name)) role = "leftArm";
    else if (/right.*(arm|shoulder)|(arm|shoulder).*right/.test(name)) role = "rightArm";
    else if (/head|neck|testa/.test(name)) role = "head";
    else if (/spine|chest|torso|body/.test(name)) role = "torso";
    if (role) bones.push({ node, role, base: node.rotation.clone() });
  });

  model.userData.updateAnimation = (seconds, moving = false) => {
    const nextAction = getAction(moving && walkClip ? walkClip : idleClip);
    if (nextAction && nextAction !== activeAction) {
      nextAction.reset().play();
      activeAction?.crossFadeTo(nextAction, 0.28, false);
      activeAction = nextAction;
    }
    const delta = lastAnimationTime === null ? 0 : Math.max(0, Math.min(0.08, seconds - lastAnimationTime));
    mixer?.update(delta);
    lastAnimationTime = seconds;

    if (!walkClip || !mixer) {
      const stride = moving ? Math.sin(seconds * 10.5) : Math.sin(seconds * 1.7) * 0.035;
      const amount = moving ? 1 : 0.22;
      bones.forEach(({ node, role, base }) => {
        node.rotation.copy(base);
        if (role === "leftLeg") node.rotation.x += stride * 0.48 * amount;
        if (role === "rightLeg") node.rotation.x -= stride * 0.48 * amount;
        if (role === "leftArm") node.rotation.x -= stride * 0.3 * amount;
        if (role === "rightArm") node.rotation.x += stride * 0.3 * amount;
        if (role === "torso") node.rotation.z += moving ? -0.045 : Math.sin(seconds * 1.7) * 0.012;
        if (role === "head") node.rotation.z += Math.sin(seconds * 1.35) * 0.018;
      });
      // Keep the feet close to the floor: only a tiny breathing lift at rest.
      asset.position.y = floorOffset + (moving ? Math.abs(Math.sin(seconds * 10.5)) * 0.018 : Math.sin(seconds * 1.7) * 0.004);
    }
  };
  model.userData.animationClips = clips.map((clip) => clip.name);
  model.userData.adventureGLBCharacter = id;
  model.userData.groundLift = 0;
  model.updateMatrixWorld(true);
  return model;
}
