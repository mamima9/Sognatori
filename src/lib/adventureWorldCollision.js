const DEFAULT_RADIUS = 0.45;
const DEFAULT_STEP = 0.12;

function isBlocked(x, z, colliders, radius) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0 || !Array.isArray(colliders)) {
    return false;
  }
  return colliders.some((collider) => {
    if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) return false;
    if (collider.type === "rect") {
      if (!Number.isFinite(collider.hw) || !Number.isFinite(collider.hd) || collider.hw < 0 || collider.hd < 0) return false;
      return Math.abs(x - collider.x) < collider.hw + radius &&
        Math.abs(z - collider.z) < collider.hd + radius;
    }
    if (!Number.isFinite(collider.r) || collider.r < 0) return false;
    return Math.hypot(x - collider.x, z - collider.z) < collider.r + radius;
  });
}

/** Swept axis-separated movement prevents tunnelling and supports wall sliding. */
export function resolveAdventureWorldMovement(x, z, dx, dz, colliders = [], options = {}) {
  if (![x, z, dx, dz].every(Number.isFinite)) return {
    x: Number.isFinite(x) ? x : 0,
    z: Number.isFinite(z) ? z : 0,
  };
  const safeColliders = Array.isArray(colliders) ? colliders : [];
  const safeOptions = options && typeof options === "object" ? options : {};
  const radius = Number.isFinite(safeOptions.radius) && safeOptions.radius >= 0 ? safeOptions.radius : DEFAULT_RADIUS;
  const step = Number.isFinite(safeOptions.step) && safeOptions.step > 0 ? safeOptions.step : DEFAULT_STEP;
  const rawBounds = {
    minX: Number.isFinite(safeOptions.minX) ? safeOptions.minX : -Infinity,
    maxX: Number.isFinite(safeOptions.maxX) ? safeOptions.maxX : Infinity,
    minZ: Number.isFinite(safeOptions.minZ) ? safeOptions.minZ : -Infinity,
    maxZ: Number.isFinite(safeOptions.maxZ) ? safeOptions.maxZ : Infinity,
  };
  const bounds = {
    minX: Math.min(rawBounds.minX, rawBounds.maxX),
    maxX: Math.max(rawBounds.minX, rawBounds.maxX),
    minZ: Math.min(rawBounds.minZ, rawBounds.maxZ),
    maxZ: Math.max(rawBounds.minZ, rawBounds.maxZ),
  };
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance)) return { x, z };
  const steps = Math.max(1, Math.ceil(distance / step));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let nextX = Math.max(bounds.minX, Math.min(bounds.maxX, x));
  let nextZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));
  for (let index = 0; index < steps; index += 1) {
    const candidateX = Math.max(bounds.minX, Math.min(bounds.maxX, nextX + stepX));
    if (!isBlocked(candidateX, nextZ, safeColliders, radius)) nextX = candidateX;
    const candidateZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, nextZ + stepZ));
    if (!isBlocked(nextX, candidateZ, safeColliders, radius)) nextZ = candidateZ;
  }
  return { x: nextX, z: nextZ };
}

export function isAdventureWorldPositionBlocked(x, z, colliders = [], radius = DEFAULT_RADIUS) {
  return isBlocked(x, z, colliders, radius);
}
