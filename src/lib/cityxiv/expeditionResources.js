export const FIELD_KIT_BONUS = 3;

export const EXPEDITION_MATERIAL_BY_FACTION = Object.freeze({
  Natura: "Germogli",
  Demone: "Braci",
  Robot: "Circuiti",
  Nuvola: "Filamenti",
  Umano: "Relitti",
  Luce: "Cristalli",
  Dolce: "Zuccheri",
  Marino: "Conchiglie",
  Orso: "Pelli",
  Mago: "Rune",
  Salato: "Sale",
});

const HIDDEN_VEIN_CHOICES = Object.freeze({
  safe: Object.freeze({ bonus: 1, actionCost: 0 }),
  deep: Object.freeze({ bonus: 3, actionCost: 1 }),
  skip: Object.freeze({ bonus: 0, actionCost: 0 }),
});

export function getHiddenVeinChoice(choice) {
  return Object.prototype.hasOwnProperty.call(HIDDEN_VEIN_CHOICES, choice)
    ? HIDDEN_VEIN_CHOICES[choice]
    : null;
}

export function getKitRecipe(bag) {
  let remaining = 3;
  const nextBag = {};
  const consumed = [];
  const entries = bag && typeof bag === "object" && !Array.isArray(bag)
    ? Object.entries(bag)
    : [];

  for (const [name, count] of entries) {
    const value = Number(count);
    const normalized = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    const spent = Math.min(normalized, remaining);
    if (spent > 0) consumed.push({ name, amount: spent });
    if (normalized - spent > 0) nextBag[name] = normalized - spent;
    remaining = Math.max(0, remaining - spent);
  }

  return { nextBag, consumed, remaining };
}

export function getValidPendingEnvironmentalEvent(saved, config) {
  const {
    availableCities = [],
    discoveryClues = {},
    zones = [],
    playerSize,
    worldWidth,
    worldHeight,
  } = config || {};
  const pending = saved?.pendingEnvironmentalEvent;
  if (!pending || typeof pending !== "object" || Array.isArray(pending)) return null;

  const map = availableCities.find((city) => city.id === pending.mapId);
  const expectedMaterial = map ? EXPEDITION_MATERIAL_BY_FACTION[map.faction] : null;
  const cluePool = map ? discoveryClues[map.faction] : null;
  const position = pending.playerPosition;
  const validPosition = position
    && typeof position === "object"
    && !Array.isArray(position)
    && Number.isFinite(position.x) && Number.isFinite(position.y)
    && position.x >= playerSize && position.x <= worldWidth - playerSize
    && position.y >= playerSize && position.y <= worldHeight - playerSize;

  const discoveryKey = map && typeof pending.zone === "string"
    ? map.id + ":" + pending.zone
    : "";
  const discovery = discoveryKey ? saved?.expeditionDiscoveries?.[discoveryKey] : null;
  const validZone = zones.some((zone) => zone.name === pending.zone);
  const expectedClues = Array.isArray(cluePool) ? cluePool.slice(0, 2) : [];
  const validDiscovery = discovery
    && discovery.city === map?.city
    && discovery.zone === pending.zone
    && validZone
    && Array.isArray(discovery.clues)
    && discovery.clues.length === 2
    && expectedClues.length === 2
    && discovery.clues.every((clue, index) => clue === expectedClues[index])
    && discovery.lastTurn === pending.turn;

  if (!map || !expectedMaterial || !Array.isArray(cluePool)
    || pending.city !== map.city
    || typeof pending.zone !== "string" || !pending.zone.trim()
    || pending.material !== expectedMaterial
    || !validPosition
    || !Number.isInteger(pending.turn) || pending.turn < 1
    || !Number.isInteger(saved?.expeditionTurn) || saved.expeditionTurn !== pending.turn
    || !validDiscovery) return null;

  return {
    city: map.city,
    zone: pending.zone,
    material: expectedMaterial,
    mapId: map.id,
    playerPosition: { x: position.x, y: position.y },
    turn: pending.turn,
  };
}
