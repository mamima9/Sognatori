import * as THREE_DEFAULT from "three";

const TYPE_SHAPES = {
  Nuvola: { torso: [0.78, 0.62, 0.48], head: 0.58, limb: 0.82, round: true },
  Dolce: { torso: [0.68, 0.7, 0.58], head: 0.54, limb: 0.9, round: true },
  Robot: { torso: [0.62, 0.72, 0.48], head: 0.5, limb: 0.92, angular: true },
  Marino: { torso: [0.72, 0.62, 0.5], head: 0.48, limb: 0.94 },
  Mago: { torso: [0.62, 0.88, 0.5], head: 0.5, limb: 0.88 },
  Umano: { torso: [0.56, 0.78, 0.42], head: 0.46, limb: 1 },
};

const TYPE_COLORS = {
  Nuvola: "#b9d8e9", Dolce: "#e8b6a1", Robot: "#91aab4",
  Marino: "#5b9eb5", Mago: "#8a78b8", Umano: "#c89b75",
};

function hashId(value = "") {
  return [...String(value)].reduce((hash, char) => ((hash * 33) ^ char.charCodeAt(0)) >>> 0, 5381);
}

export function getSognatoreRigProfile(character = {}) {
  const shape = TYPE_SHAPES[character.tipo] || TYPE_SHAPES.Umano;
  const seed = hashId(character.id || character.nome);
  const variation = (seed % 9) / 100;
  return {
    id: String(character.id || "unknown"),
    name: String(character.nome || "Sognatore"),
    type: String(character.tipo || "Sognatore"),
    torso: [...shape.torso],
    head: shape.head * (1 + variation),
    limb: shape.limb * (1 + variation * 0.5),
    round: Boolean(shape.round),
    angular: Boolean(shape.angular),
    color: TYPE_COLORS[character.tipo] || "#a7b49a",
    variation,
  };
}

function addPart(parent, geometry, material, name, position, scale = [1, 1, 1]) {
  const mesh = new THREE_DEFAULT.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function bone(parent, name, position) {
  const item = new THREE_DEFAULT.Bone();
  item.name = name;
  item.position.set(...position);
  parent.add(item);
  return item;
}

function capsule(THREE, radius, length, material, name) {
  const geometry = new THREE.CapsuleGeometry(radius, length, 3, 7);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a genuinely articulated Three.js character rig from named bones and
 * independently attached anatomical meshes. The artwork remains the identity
 * reference; custom per-character sculpting is a separate asset-authoring step.
 */
export function createSognatoreRiggedModel(THREE, character, options = {}) {
  if (!THREE || !character) return null;
  const profile = getSognatoreRigProfile(character);
  const height = Number.isFinite(options.targetHeight) ? options.targetHeight : 2.1;
  const scale = height / 2.1;
  const root = new THREE.Group();
  root.name = `sognatore-rig-${profile.id}`;
  root.scale.setScalar(scale);
  const rig = new THREE.Group();
  rig.name = "anatomical-rig";
  root.add(rig);

  const main = new THREE.MeshStandardMaterial({ color: profile.color, roughness: 0.82 });
  const shade = new THREE.MeshStandardMaterial({ color: new THREE.Color(profile.color).multiplyScalar(0.72), roughness: 0.9 });
  const detail = new THREE.MeshStandardMaterial({ color: "#292b34", roughness: 0.7 });
  const sphere = (radius, material, name, position, dimensions = [1, 1, 1], parent = rig) =>
    addPart(parent, new THREE.SphereGeometry(radius, 12, 9), material, name, position, dimensions);
  const hips = bone(rig, "hips", [0, 0.86, 0]);
  const spine = bone(hips, "spine", [0, 0.18, 0]);
  const chest = bone(spine, "chest", [0, 0.2, 0]);
  const neck = bone(chest, "neck", [0, 0.38, 0]);
  const head = bone(neck, "head", [0, 0.12, 0]);
  const torsoGeometry = profile.angular
    ? new THREE.BoxGeometry(1, 1, 0.78, 2, 2, 2)
    : new THREE.SphereGeometry(0.5, 16, 12);
  addPart(chest, torsoGeometry, main, "torso", [0, 0.02, 0], profile.angular ? profile.torso : profile.torso.map((v) => v * 1.15));
  sphere(profile.head, main, "head-mesh", [0, 0, 0], [1, 1.05, 0.92], head);
  sphere(0.075, detail, "eye-left", [-profile.head * 0.36, 0.04, profile.head * 0.78], [1, 1, 0.5], head);
  sphere(0.075, detail, "eye-right", [profile.head * 0.36, 0.04, profile.head * 0.78], [1, 1, 0.5], head);
  sphere(0.31, shade, "pelvis", [0, 0, 0], [1.05, 0.72, 0.9], hips);

  const limbs = {};
  for (const side of [-1, 1]) {
    const label = side < 0 ? "left" : "right";
    const shoulder = bone(chest, `${label}-shoulder`, [side * 0.34, 0.23, 0]);
    const elbow = bone(shoulder, `${label}-elbow`, [side * 0.31 * profile.limb, -0.02, 0]);
    const hand = bone(elbow, `${label}-hand`, [side * 0.25 * profile.limb, -0.02, 0]);
    shoulder.add(capsule(THREE, 0.105, 0.27, main, `${label}-upper-arm`));
    shoulder.children.at(-1).position.x = side * 0.15;
    shoulder.children.at(-1).rotation.z = -side * Math.PI / 2;
    elbow.add(capsule(THREE, 0.082, 0.23, shade, `${label}-forearm`));
    elbow.children.at(-1).position.x = side * 0.12;
    elbow.children.at(-1).rotation.z = -side * Math.PI / 2;
    sphere(0.105, main, `${label}-hand-mesh`, [0, 0, 0], [1, 0.8, 0.7], hand);

    const thigh = bone(hips, `${label}-thigh`, [side * 0.18, -0.12, 0]);
    const knee = bone(thigh, `${label}-knee`, [0, -0.32 * profile.limb, 0]);
    const ankle = bone(knee, `${label}-ankle`, [0, -0.31 * profile.limb, 0]);
    thigh.add(capsule(THREE, 0.13, 0.22, main, `${label}-upper-leg`));
    knee.add(capsule(THREE, 0.095, 0.22, shade, `${label}-lower-leg`));
    sphere(0.14, shade, `${label}-foot`, [0, -0.02, 0.09], [1, 0.62, 1.45], ankle);
    limbs[label] = { shoulder, elbow, hand, thigh, knee, ankle };
  }

  const skeleton = new THREE.Skeleton([
    hips, spine, chest, neck, head,
    limbs.left.shoulder, limbs.left.elbow, limbs.left.hand,
    limbs.right.shoulder, limbs.right.elbow, limbs.right.hand,
    limbs.left.thigh, limbs.left.knee, limbs.left.ankle,
    limbs.right.thigh, limbs.right.knee, limbs.right.ankle,
  ]);
  skeleton.calculateInverses();
  rig.userData.skeleton = skeleton;
  rig.userData.bones = { hips, spine, chest, neck, head, limbs };
  root.userData.sognatoreModel = true;
  root.userData.modelKind = "articulated-anatomical-rig";
  root.userData.characterId = profile.id;
  root.userData.profile = profile;
  root.userData.updateAnimation = (time = 0, moving = false) => {
    const speed = moving ? 1 : 0.24;
    const stride = moving ? Math.sin(time * 9) * 0.48 : Math.sin(time * 1.8) * 0.035;
    limbs.left.shoulder.rotation.z = stride * 0.72;
    limbs.right.shoulder.rotation.z = -stride * 0.72;
    limbs.left.thigh.rotation.x = stride;
    limbs.right.thigh.rotation.x = -stride;
    limbs.left.elbow.rotation.z = -0.12 * speed;
    limbs.right.elbow.rotation.z = 0.12 * speed;
    head.rotation.y = Math.sin(time * 1.1) * 0.045;
    chest.rotation.z = Math.sin(time * 2.1) * (moving ? 0.025 : 0.012);
  };
  return root;
}

export function getSognatoreRigBoneNames(character = {}) {
  const model = createSognatoreRiggedModel(THREE_DEFAULT, character);
  if (!model) return [];
  const names = [];
  model.traverse((node) => { if (node.isBone) names.push(node.name); });
  return names;
}
