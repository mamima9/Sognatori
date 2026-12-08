import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const ADVENTURE_GLB_MODELS = Object.freeze({
  biglia: "/models/biglia.glb",
  brama: "/models/brama.glb",
  cancucc: "/models/Cancuccio_ottimizzato%20(1).glb",
  rullino: "/models/model%20(5).glb",
});

export function isAdventureGLBCharacter(characterId) {
  return Object.prototype.hasOwnProperty.call(ADVENTURE_GLB_MODELS, String(characterId || "").toLowerCase());
}

export async function loadAdventureGLBModel(characterId, { targetHeight = 2.15 } = {}) {
  const id = String(characterId || "").toLowerCase();
  const url = ADVENTURE_GLB_MODELS[id];
  if (!url) throw new Error("Modello GLB non configurato: " + id);

  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error("Il modello GLB " + id + " non ha dimensioni valide.");

  const scale = targetHeight / size.y;
  model.scale.setScalar(scale);
  // Ricalcola i bounds dopo la scala: gestisce correttamente GLB con root/nodi
  // traslati e garantisce che il punto più basso del modello tocchi il terreno.
  model.position.set(0, 0, 0);
  model.updateMatrixWorld(true);
  const scaledBounds = new THREE.Box3().setFromObject(model);
  const scaledCenter = scaledBounds.getCenter(new THREE.Vector3());
  model.position.set(-scaledCenter.x, -scaledBounds.min.y + 0.015, -scaledCenter.z);
  model.updateMatrixWorld(true);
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
  model.userData.adventureGLBCharacter = id;
  model.userData.groundLift = 0;
  model.updateMatrixWorld(true);
  return model;
}
