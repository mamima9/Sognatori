const DEFAULT_RADIUS = 0.45;
const DEFAULT_STEP = 0.12;

function isBlocked(x, z, colliders, radius) {
  return colliders.some((collider) => {
    if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) return false;
    if (collider.type === "rect") {
      const hw = Number.isFinite(collider.hw) ? Math.max(0, collider.hw) : 0;
      const hd = Number.isFinite(collider.hd) ? Math.max(0, collider.hd) : 0;
      return Math.abs(x - collider.x) < hw + radius &&
        Math.abs(z - collider.z) < hd + radius;
    }
    const r = Number.isFinite(collider.r) ? Math.max(0, collider.r) : 0;
    return Math.hypot(x - collider.x, z - collider.z) < r + radius;
  });
}

/** Swept axis-separated movement prevents tunnelling and supports wall sliding. */
export function resolveAdventureWorldMovement(x, z, dx, dz, colliders = [], options = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0 };
  dx = Number.isFinite(dx) ? dx : 0;
  dz = Number.isFinite(dz) ? dz : 0;
  colliders = Array.isArray(colliders) ? colliders : [];
  const radius = Number.isFinite(options.radius) ? Math.max(0, options.radius) : DEFAULT_RADIUS;
  const step = Number.isFinite(options.step) && options.step > 0 ? options.step : DEFAULT_STEP;
  const bounds = {
    minX: Number.isFinite(options.minX) ? options.minX : -Infinity,
    maxX: Number.isFinite(options.maxX) ? options.maxX : Infinity,
    minZ: Number.isFinite(options.minZ) ? options.minZ : -Infinity,
    maxZ: Number.isFinite(options.maxZ) ? options.maxZ : Infinity,
  };
  const distance = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(distance / step));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let nextX = x;
  let nextZ = z;

  for (let index = 0; index < steps; index += 1) {
    const candidateX = Math.max(bounds.minX, Math.min(bounds.maxX, nextX + stepX));
    if (!isBlocked(candidateX, nextZ, colliders, radius)) nextX = candidateX;

    const candidateZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, nextZ + stepZ));
    if (!isBlocked(nextX, candidateZ, colliders, radius)) nextZ = candidateZ;
  }

  return { x: nextX, z: nextZ };
}

export function isAdventureWorldPositionBlocked(x, z, colliders = [], radius = DEFAULT_RADIUS) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return isBlocked(x, z, Array.isArray(colliders) ? colliders : [], Number.isFinite(radius) ? Math.max(0, radius) : DEFAULT_RADIUS);
}
