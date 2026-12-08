const DEFAULT_RADIUS = 0.45;
const DEFAULT_STEP = 0.12;
const MAX_SWEEP_STEPS = 2048;

function normalizeColliderList(colliders) {
  return Array.isArray(colliders) ? colliders : [];
}

function isBlocked(x, z, colliders, radius) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return normalizeColliderList(colliders).some((collider) => {
    if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) return false;
    if (collider.type === "rect") {
      if (!Number.isFinite(collider.hw) || !Number.isFinite(collider.hd) || collider.hw < 0 || collider.hd < 0) return false;
      return Math.abs(x - collider.x) < collider.hw + radius && Math.abs(z - collider.z) < collider.hd + radius;
    }
    if (!Number.isFinite(collider.r) || collider.r < 0) return false;
    return Math.hypot(x - collider.x, z - collider.z) < collider.r + radius;
  });
}

function getTotalPenetration(x, z, colliders, radius) {
  return normalizeColliderList(colliders).reduce((total, collider) => {
    if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) return total;
    if (collider.type === "rect") {
      if (!Number.isFinite(collider.hw) || !Number.isFinite(collider.hd) || collider.hw < 0 || collider.hd < 0) return total;
      const overlapX = collider.hw + radius - Math.abs(x - collider.x);
      const overlapZ = collider.hd + radius - Math.abs(z - collider.z);
      return total + (overlapX > 0 && overlapZ > 0 ? Math.min(overlapX, overlapZ) : 0);
    }
    if (!Number.isFinite(collider.r) || collider.r < 0) return total;
    return total + Math.max(0, collider.r + radius - Math.hypot(x - collider.x, z - collider.z));
  }, 0);
}

/** Swept axis-separated movement prevents tunnelling and supports wall sliding. */
export function resolveAdventureWorldMovement(x, z, dx, dz, colliders = [], options = {}) {
  const safeOptions = options && typeof options === "object" && !Array.isArray(options) ? options : {};
  const radius = Number.isFinite(safeOptions.radius) && safeOptions.radius >= 0 ? safeOptions.radius : DEFAULT_RADIUS;
  const step = Number.isFinite(safeOptions.step) && safeOptions.step > 0 ? safeOptions.step : DEFAULT_STEP;
  let minX = Number.isFinite(safeOptions.minX) ? safeOptions.minX : -Infinity;
  let maxX = Number.isFinite(safeOptions.maxX) ? safeOptions.maxX : Infinity;
  let minZ = Number.isFinite(safeOptions.minZ) ? safeOptions.minZ : -Infinity;
  let maxZ = Number.isFinite(safeOptions.maxZ) ? safeOptions.maxZ : Infinity;
  if (minX > maxX) [minX, maxX] = [maxX, minX];
  if (minZ > maxZ) [minZ, maxZ] = [maxZ, minZ];

  const validStart = Number.isFinite(x) && Number.isFinite(z);
  const startX = Math.max(minX, Math.min(maxX, Number.isFinite(x) ? x : 0));
  const startZ = Math.max(minZ, Math.min(maxZ, Number.isFinite(z) ? z : 0));
  const stableStart = { x: startX, z: startZ };
  if (!validStart || !Number.isFinite(dx) || !Number.isFinite(dz)) return stableStart;

  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance)) return stableStart;
  const steps = Math.max(1, Math.ceil(distance / step));
  if (!Number.isFinite(steps) || steps > MAX_SWEEP_STEPS) return stableStart;

  const safeColliders = normalizeColliderList(colliders);
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let nextX = startX;
  let nextZ = startZ;

  for (let index = 0; index < steps; index += 1) {
    const candidateX = Math.max(minX, Math.min(maxX, nextX + stepX));
    const currentPenetrationX = getTotalPenetration(nextX, nextZ, safeColliders, radius);
    const candidatePenetrationX = getTotalPenetration(candidateX, nextZ, safeColliders, radius);
    if (!isBlocked(candidateX, nextZ, safeColliders, radius)
      || (currentPenetrationX > 0 && candidatePenetrationX < currentPenetrationX - 1e-4)) nextX = candidateX;

    const candidateZ = Math.max(minZ, Math.min(maxZ, nextZ + stepZ));
    const currentPenetrationZ = getTotalPenetration(nextX, nextZ, safeColliders, radius);
    const candidatePenetrationZ = getTotalPenetration(nextX, candidateZ, safeColliders, radius);
    if (!isBlocked(nextX, candidateZ, safeColliders, radius)
      || (currentPenetrationZ > 0 && candidatePenetrationZ < currentPenetrationZ - 1e-4)) nextZ = candidateZ;
  }

  return { x: nextX, z: nextZ };
}

export function isAdventureWorldPositionBlocked(x, z, colliders = [], radius = DEFAULT_RADIUS) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Array.isArray(colliders)) return false;
  const safeRadius = Number.isFinite(radius) && radius >= 0 ? radius : DEFAULT_RADIUS;
  return isBlocked(x, z, colliders, safeRadius);
}
