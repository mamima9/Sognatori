const freezeLayout = (points) => Object.freeze(points.map((point) => Object.freeze(point)));

export const ADVENTURE_CITY_HOUSE_LAYOUTS = Object.freeze({
  cloud: freezeLayout([[-14,-10],[14,-10],[-15,1],[15,1],[-10,11],[10,11]]),
  lava: freezeLayout([[-13,-11],[13,-11],[-15,0],[15,0],[-9,12],[9,12]]),
  circuit: freezeLayout([[-14,-9],[14,-9],[-14,2],[14,2],[-8,12],[8,12]]),
  forest: freezeLayout([[-13,-10],[13,-10],[-15,1],[15,1],[-9,11],[9,11]]),
  ocean: freezeLayout([[-14,-9],[14,-9],[-15,2],[15,2],[-9,12],[9,12]]),
  desert: freezeLayout([[-14,-11],[14,-11],[-15,0],[15,0],[-9,12],[9,12]]),
  candy: freezeLayout([[-13,-9],[13,-9],[-15,2],[15,2],[-9,12],[9,12]]),
  mountain: freezeLayout([[-14,-10],[14,-10],[-15,1],[15,1],[-9,11],[9,11]]),
  crystal: freezeLayout([[-14,-9],[14,-9],[-15,2],[15,2],[-9,12],[9,12]]),
  arcane: freezeLayout([[-13,-11],[13,-11],[-15,0],[15,0],[-9,12],[9,12]]),
  prairie: freezeLayout([[-13,-9],[13,-9],[-15,2],[15,2],[-9,12],[9,12]]),
  sun: freezeLayout([[-14,-10],[14,-10],[-15,1],[15,1],[-9,11],[9,11]]),
  coffee: freezeLayout([[-13,-10],[13,-10],[-15,1],[15,1],[-9,11],[9,11]]),
});

const DEFAULT_HOUSE_LAYOUT = freezeLayout([[-13,-9],[13,-9],[-13,1],[13,1],[-8,11],[8,11]]);

export const ADVENTURE_CITY_BENCH_SPOTS = freezeLayout([
  [-7.2,-20.5],
  [7.2,-20.5],
  [-5.1,-25],
  [5.1,-25],
]);

export const ADVENTURE_CITY_PLANTER_SPOTS = freezeLayout([
  [-16,-24],
  [16,-24],
  [-16,15],
  [16,15],
]);

export function getAdventureCityHouseLayout(biome) {
  return ADVENTURE_CITY_HOUSE_LAYOUTS[biome] || DEFAULT_HOUSE_LAYOUT;
}

export function getAdventureHouseDoorApproach(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { x, z: z + 2.85 };
}

/**
 * House walls and the closed front door are solid collision barriers.
 * Players can still interact from the authored approach point outside the door,
 * but cannot walk through the doorway into the house volume.
 */
export function getAdventureHouseCollisionFootprints(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
  const wallZ = z + 1.9;
  return [
    { type: "rect", x: x - 1.9, z, hw: 0.12, hd: 1.9 },
    { type: "rect", x: x + 1.9, z, hw: 0.12, hd: 1.9 },
    { type: "rect", x, z: z - 1.9, hw: 2, hd: 0.12 },
    { type: "rect", x: x - 1.4, z: wallZ, hw: 0.6, hd: 0.18 },
    { type: "rect", x: x + 1.4, z: wallZ, hw: 0.6, hd: 0.18 },
    // A continuous, generously padded barrier keeps the closed doorway solid.
    { type: "rect", x, z: z + 2.02, hw: 1.22, hd: 0.3 },
  ];
}

function collidesWithFootprint(x, z, footprint, radius) {
  if (!footprint || !Number.isFinite(footprint.x) || !Number.isFinite(footprint.z)) return false;
  if (footprint.type === "rect") {
    if (!Number.isFinite(footprint.hw) || !Number.isFinite(footprint.hd)) return false;
    return Math.abs(x - footprint.x) < Math.max(0, footprint.hw) + radius &&
      Math.abs(z - footprint.z) < Math.max(0, footprint.hd) + radius;
  }
  if (!Number.isFinite(footprint.r) || footprint.r < 0) return false;
  return Math.hypot(x - footprint.x, z - footprint.z) < footprint.r + radius;
}

/**
 * Deterministic spiral placement for wild Sognatori. It reserves enough room for
 * their animated wander/habitat and never silently falls back into a solid object.
 */
export function findSafeAdventureSognatoreSpawn(preferred, blockers = [], options = {}) {
  if (!preferred || !Number.isFinite(preferred.x) || !Number.isFinite(preferred.z)) return null;
  const radius = Number.isFinite(options.radius) && options.radius >= 0 ? options.radius : 2.4;
  const minX = Number.isFinite(options.minX) ? options.minX : -16;
  const maxX = Number.isFinite(options.maxX) ? options.maxX : 16;
  const minZ = Number.isFinite(options.minZ) ? options.minZ : -37;
  const maxZ = Number.isFinite(options.maxZ) ? options.maxZ : 15;
  const step = Number.isFinite(options.step) && options.step > 0 ? options.step : 1.25;
  const spokes = Number.isInteger(options.spokes) && options.spokes >= 8 ? options.spokes : 24;
  const maxSearchRadius = Number.isFinite(options.maxSearchRadius) && options.maxSearchRadius > 0
    ? options.maxSearchRadius
    : 26;
  const obstacles = Array.isArray(blockers) ? blockers : [];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const origin = {
    x: clamp(preferred.x, minX + radius, maxX - radius),
    z: clamp(preferred.z, minZ + radius, maxZ - radius),
  };
  const isSafe = (candidate) =>
    candidate.x >= minX + radius &&
    candidate.x <= maxX - radius &&
    candidate.z >= minZ + radius &&
    candidate.z <= maxZ - radius &&
    !obstacles.some((obstacle) => collidesWithFootprint(candidate.x, candidate.z, obstacle, radius));

  if (isSafe(origin)) return origin;

  for (let ring = step; ring <= maxSearchRadius; ring += step) {
    for (let spoke = 0; spoke < spokes; spoke += 1) {
      const angle = (spoke / spokes) * Math.PI * 2 + ((Math.round(ring / step) % 2) * Math.PI) / spokes;
      const candidate = {
        x: clamp(origin.x + Math.cos(angle) * ring, minX + radius, maxX - radius),
        z: clamp(origin.z + Math.sin(angle) * ring, minZ + radius, maxZ - radius),
      };
      if (isSafe(candidate)) return candidate;
    }
  }

  for (let z = minZ + radius; z <= maxZ - radius; z += step) {
    for (let x = minX + radius; x <= maxX - radius; x += step) {
      const candidate = { x, z };
      if (isSafe(candidate)) return candidate;
    }
  }

  return null;
}
