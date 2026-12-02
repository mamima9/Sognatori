const FLOWER_COLORS = Object.freeze(["#f3c7d0", "#f5dc8a", "#d7c3f4", "#fff0d2", "#c5e6db"]);

function seeded(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function isReserved(stage, x, z) {
  if (Math.abs(x) < 4.7) return true;
  if (Math.hypot(x, z + 32) < 5.2) return true;

  if (stage === 0) {
    if (Math.hypot(x + 8, z + 10) < 4.8) return true;
    if (Math.hypot(x - 8, z + 12) < 4.8) return true;
    if (Math.hypot(x - 3.8, z + 15) < 2.8) return true;
    if (Math.hypot(x + 6, z + 18) < 1.8) return true;
    if (Math.hypot(x - 3, z + 5) < 1.8) return true;
    if (Math.hypot(x + 4, z + 8) < 1.8) return true;
  }

  if (stage === 1) {
    if (Math.abs(x - 7) < 3.1 && z < -7 && z > -34) return true;
    if (Math.hypot(x + 3, z + 17) < 2) return true;
    if (Math.hypot(x - 10, z + 21) < 1.8) return true;
  }

  if (stage === 2 && Math.abs(x) < 5.4 && z < -2 && z > -42) return true;
  return false;
}

/**
 * Deterministic decorative placements for Lumequieto's low-poly biomes.
 * These objects never affect collision, interaction, inventory or save state.
 */
export function createLumequietoScenery(stage = 0, { density = 1 } = {}) {
  const safeStage = Number.isInteger(stage) ? Math.max(0, Math.min(3, stage)) : 0;
  const safeDensity = Number.isFinite(density) ? Math.max(0, Math.min(1, density)) : 1;
  if (safeStage === 3 || safeDensity === 0) {
    return { grass: [], flowers: [], stones: [] };
  }

  const random = seeded(0x51a7 + safeStage * 7919);
  const base = safeStage === 1
    ? { grass: 520, flowers: 74, stones: 68 }
    : safeStage === 2
      ? { grass: 100, flowers: 12, stones: 92 }
      : { grass: 360, flowers: 92, stones: 38 };
  const target = Object.fromEntries(
    Object.entries(base).map(([key, count]) => [key, Math.round(count * safeDensity)]),
  );
  const scenery = { grass: [], flowers: [], stones: [] };
  const maxAttempts = Math.max(100, (target.grass + target.flowers + target.stones) * 8);

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (
      scenery.grass.length >= target.grass
      && scenery.flowers.length >= target.flowers
      && scenery.stones.length >= target.stones
    ) break;

    const x = random() * 44 - 22;
    const z = -2 - random() * 42;
    if (isReserved(safeStage, x, z)) continue;

    const scale = 0.65 + random() * 0.65;
    const rotation = random() * Math.PI * 2;
    if (scenery.grass.length < target.grass) {
      scenery.grass.push({ x, z, scale, rotation, tint: Math.floor(random() * 3) });
    }

    if (scenery.flowers.length < target.flowers && random() > 0.48) {
      const flowerX = Math.max(-21.8, Math.min(21.8, x + (random() - 0.5) * 0.9));
      const flowerZ = Math.max(-43.8, Math.min(-2.2, z + (random() - 0.5) * 0.9));
      if (!isReserved(safeStage, flowerX, flowerZ)) {
        scenery.flowers.push({
          x: flowerX,
          z: flowerZ,
          scale: 0.7 + random() * 0.55,
          rotation,
          color: FLOWER_COLORS[Math.floor(random() * FLOWER_COLORS.length)],
        });
      }
    }

    if (scenery.stones.length < target.stones && random() > 0.62) {
      const stoneX = Math.max(-21.8, Math.min(21.8, x + (random() - 0.5) * 1.4));
      const stoneZ = Math.max(-43.8, Math.min(-2.2, z + (random() - 0.5) * 1.4));
      if (!isReserved(safeStage, stoneX, stoneZ)) {
        scenery.stones.push({
          x: stoneX,
          z: stoneZ,
          scale: 0.45 + random() * 0.9,
          rotation,
        });
      }
    }
  }

  return scenery;
}
