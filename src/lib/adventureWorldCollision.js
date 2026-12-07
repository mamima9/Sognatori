const DEFAULT_RADIUS = 0.45;
const DEFAULT_STEP = 0.12;
const MAX_SWEEP_STEPS = 512;

function isBlocked(x, z, colliders, radius) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Array.isArray(colliders)) return false;
  const safeRadius = Number.isFinite(radius) && radius >= 0 ? radius : DEFAULT_RADIUS;
  return colliders.some((collider) => {
    if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) return false;
    if (collider.type === "rect") {
      if (!Number.isFinite(collider.hw) || !Number.isFinite(collider.hd) || collider.hw < 0 || collider.hd < 0) return false;
      return Math.abs(x - collider.x) < collider.hw + safeRadius &&
        Math.abs(z - collider.z) < collider.hd + safeRadius;
    }
    if (!Number.isFinite(collider.r) || collider.r < 0) return false;
    return Math.hypot(x - collider.x, z - collider.z) < collider.r + safeRadius;
  });
}

/** Swept axis-separated movement prevents tunnelling and supports wall sliding. */
export function resolveAdventureWorldMovement(x, z, dx, dz, colliders = [], options = {}) {
  if (![x, z, dx, dz].every(Number.isFinite)) {
    return { x: Number.isFinite(x) ? x : 0, z: Number.isFinite(z) ? z : 0 };
  }
  const safeColliders = Array.isArray(colliders) ? colliders : [];
  const safeOptions = options && typeof options === "object" ? options : {};
  const radius = Number.isFinite(safeOptions.radius) && safeOptions.radius >= 0 ? safeOptions.radius : DEFAULT_RADIUS;
  const step = Number.isFinite(safeOptions.step) && safeOptions.step > 0 ? safeOptions.step : DEFAULT_STEP;
  const normalizeRange = (minimum, maximum) => {
    const min = Number.isFinite(minimum) ? minimum : -Infinity;
    const max = Number.isFinite(maximum) ? maximum : Infinity;
    return min <= max ? [min, max] : [max, min];
  };
  const [minX, maxX] = normalizeRange(safeOptions.minX, safeOptions.maxX);
  const [minZ, maxZ] = normalizeRange(safeOptions.minZ, safeOptions.maxZ);
  const bounds = { minX, maxX, minZ, maxZ };
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance)) return { x, z };
  const steps = Math.max(1, Math.ceil(distance / step));
  if (steps > MAX_SWEEP_STEPS) return { x, z };
  const stepX = dx / steps;
  const stepZ = dz / steps;
  // Clamp an invalid finite starting point even when the requested movement is zero.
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
