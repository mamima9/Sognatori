const INTERIOR_LIMITS = { minX: -4.8, maxX: 4.8, minZ: -4.5, maxZ: 4.85 };
const INTERIOR_OBSTACLES = [
  // West-wall bookcase: keep the authored reading position at x=-4.1 clear.
  { minX: -5.35, maxX: -4.42, minZ: -2.05, maxZ: -0.75 },
  // Central table and legs: leave the approach to the resident unobstructed.
  { minX: 1.62, maxX: 4.18, minZ: -2.48, maxZ: -0.92 },
];

function blocked(x, z, radius) {
  return INTERIOR_OBSTACLES.some((obstacle) =>
    x + radius > obstacle.minX &&
    x - radius < obstacle.maxX &&
    z + radius > obstacle.minZ &&
    z - radius < obstacle.maxZ
  );
}

/** Resolve one movement step with wall limits and axis sliding around solid furniture. */
export function resolveAdventureInteriorMovement(x, z, dx, dz, radius = 0.28) {
  if (![x, z, dx, dz].every(Number.isFinite)) {
    return { x: Number.isFinite(x) ? x : 0, z: Number.isFinite(z) ? z : 0 };
  }
  const safeRadius = Number.isFinite(radius) && radius >= 0 ? radius : 0.28;
  // Recover an out-of-bounds spawn before applying movement; otherwise a blocked
  // first step could preserve an invalid position forever.
  const startX = Math.max(INTERIOR_LIMITS.minX, Math.min(INTERIOR_LIMITS.maxX, x));
  const startZ = Math.max(INTERIOR_LIMITS.minZ, Math.min(INTERIOR_LIMITS.maxZ, z));
  const nextX = Math.max(INTERIOR_LIMITS.minX, Math.min(INTERIOR_LIMITS.maxX, startX + dx));
  const resolvedX = blocked(nextX, startZ, safeRadius) ? startX : nextX;
  const nextZ = Math.max(INTERIOR_LIMITS.minZ, Math.min(INTERIOR_LIMITS.maxZ, startZ + dz));
  const resolvedZ = blocked(resolvedX, nextZ, safeRadius) ? startZ : nextZ;
  return { x: resolvedX, z: resolvedZ };
}

export function isAdventureInteriorPositionBlocked(x, z, radius = 0.28) {
  return blocked(x, z, radius);
}
