export const FIELD_KIT_BONUS = 3;
export const EXTRA_CITY_EXPEDITION_MATERIALS = Object.freeze(["Lanterne", "Caramelle", "Chicchi"]);

/**
 * Calculate the exact material payout for the next catalogued clue.
 * A carried field kit is consumed by one discovery and adds its bonus once.
 */
export function getExpeditionClueReward(discoveryCount, availableKits = 0) {
  if (!Number.isInteger(discoveryCount) || discoveryCount < 0) return null;

  const kitCount = Number.isInteger(availableKits) ? Math.max(0, availableKits) : 0;
  const kitUsed = kitCount > 0;
  const kitBonus = kitUsed ? FIELD_KIT_BONUS : 0;

  return {
    amount: 1 + (discoveryCount % 2) + kitBonus,
    kitUsed,
    kitBonus,
  };
}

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

// Each standard faction gives the same three-way decision a distinct identity.
// The shared choice economy stays consistent while the world feels authored.
const HIDDEN_VEIN_PRESENTATIONS = Object.freeze({
  Natura: Object.freeze({
    title: "Radice pulsante", sigil: "✿", accent: "#9edb7b",
    description: "Una radice antica pulsa sotto il terreno e trattiene {material}. Puoi prelevare un campione oppure dedicare un'altra azione a un'estrazione più profonda.",
  }),
  Demone: Object.freeze({
    title: "Nucleo di brace", sigil: "♨", accent: "#ff8752",
    description: "Tra le pietre annerite arde un nucleo che custodisce {material}. Il calore cresce: puoi raccogliere un frammento o rischiare un'estrazione più profonda.",
  }),
  Robot: Object.freeze({
    title: "Nodo di conduzione", sigil: "⌘", accent: "#91d4dc",
    description: "Un condotto sepolto porta a un deposito di {material}. Il circuito è instabile: un prelievo rapido è sicuro, mentre forzarlo richiede un'altra azione.",
  }),
  Nuvola: Object.freeze({
    title: "Filamento sospeso", sigil: "≈", accent: "#d5ecf6",
    description: "Un filamento sospeso tra le correnti trattiene {material}. Puoi liberarne una parte subito oppure ancorarti per recuperare una quantità maggiore.",
  }),
  Umano: Object.freeze({
    title: "Deposito dimenticato", sigil: "⌂", accent: "#d8b98e",
    description: "Sotto un vecchio segnale si nasconde una riserva di {material}. Le tracce indicano che qualcuno l'ha lasciata per i viandanti.",
  }),
  Luce: Object.freeze({
    title: "Scheggia aurorale", sigil: "✧", accent: "#f5df8b",
    description: "Una scheggia aurorale illumina una vena di {material}. La luce si sta spegnendo: scegli quanto raccogliere prima che svanisca.",
  }),
  Dolce: Object.freeze({
    title: "Cristallo candito", sigil: "✣", accent: "#f2b4d0",
    description: "Una crosta candita custodisce {material}. È fragile: puoi staccarne un campione oppure scavare con più cura per recuperare altro.",
  }),
  Marino: Object.freeze({
    title: "Conchiglia fossile", sigil: "≋", accent: "#78cde7",
    description: "Una conchiglia fossile protegge un deposito di {material}. La marea sta tornando: puoi raccogliere subito o approfondire la ricerca.",
  }),
  Orso: Object.freeze({
    title: "Traccia del branco", sigil: "ᛟ", accent: "#c59a6b",
    description: "Tra le radici il branco ha lasciato una riserva di {material}. Le impronte sono fresche: raccogli con cautela o cerca la parte più profonda.",
  }),
  Mago: Object.freeze({
    title: "Sigillo arcano", sigil: "✦", accent: "#c2a4f5",
    description: "Un sigillo incompleto trattiene {material} sotto la superficie. La runa reagisce al tuo tocco: un prelievo rapido o un'estrazione più impegnativa.",
  }),
  Salato: Object.freeze({
    title: "Crosta cristallina", sigil: "❖", accent: "#c9d9df",
    description: "Una crosta cristallina rivela una vena di {material}. Il vento sta erodendo il deposito: puoi raccogliere un campione o scavare più a fondo.",
  }),
});

export function getHiddenVeinPresentation(faction, material = "risorsa") {
  if (!Object.prototype.hasOwnProperty.call(HIDDEN_VEIN_PRESENTATIONS, faction)) return null;
  const presentation = HIDDEN_VEIN_PRESENTATIONS[faction];
  const safeMaterial = typeof material === "string" && material.trim()
    ? material.trim().slice(0, 40)
    : "risorsa";
  return {
    ...presentation,
    description: presentation.description.replace("{material}", safeMaterial),
  };
}

const EXPEDITION_MATERIALS = new Set([...Object.values(EXPEDITION_MATERIAL_BY_FACTION), ...EXTRA_CITY_EXPEDITION_MATERIALS]);

export function normalizeExpeditionMaterials(bag) {
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return {};

  const entries = [];
  for (const [name, count] of Object.entries(bag)) {
    const hasNumericValue = typeof count === "number"
      || (typeof count === "string" && count.trim() !== "");
    const value = hasNumericValue ? Number(count) : Number.NaN;
    if (!Number.isFinite(value) || value < 0) continue;
    entries.push([name, Math.floor(value)]);
  }

  // Object.fromEntries safely preserves legacy keys such as "__proto__" as data.
  return Object.fromEntries(entries);
}


/**
 * Restore only authored, structurally valid discovery progress from local saves.
 * A clue list must be a contiguous prefix of the active faction's authored pool;
 * malformed rows are omitted before the journal or exploration logic can read them.
 */
export function normalizeExpeditionDiscoveries(discoveries, config = {}) {
  const {
    availableCities = [],
    discoveryClues = {},
    zones = [],
    currentTurn,
  } = config;

  if (!discoveries || typeof discoveries !== "object" || Array.isArray(discoveries)) return {};

  const normalizedEntries = [];
  for (const [key, record] of Object.entries(discoveries)) {
    const separator = key.indexOf(":");
    if (separator <= 0 || !record || typeof record !== "object" || Array.isArray(record)) continue;

    const mapId = key.slice(0, separator);
    const city = availableCities.find((candidate) => candidate?.id === mapId);
    if (!city || typeof city.city !== "string" || !EXPEDITION_MATERIAL_BY_FACTION[city.faction]) continue;

    const zone = typeof record.zone === "string" ? record.zone.trim() : "";
    const authoredZone = Array.isArray(zones) && zones.some((candidate) => candidate?.name === zone);
    if (!zone || zone.length > 64 || !authoredZone
      || key !== mapId + ":" + zone || record.city !== city.city) continue;

    const cluePool = discoveryClues[city.faction];
    if (!Array.isArray(cluePool) || cluePool.length === 0 || !Array.isArray(record.clues)) continue;

    const clues = [];
    const count = Math.min(record.clues.length, cluePool.length);
    for (let index = 0; index < count; index += 1) {
      if (record.clues[index] !== cluePool[index]) break;
      clues.push(cluePool[index]);
    }
    if (clues.length === 0) continue;

    const normalized = { city: city.city, zone, clues };
    if (Number.isInteger(record.lastTurn)
      && record.lastTurn > 0
      && (!Number.isInteger(currentTurn) || record.lastTurn <= currentTurn)) {
      normalized.lastTurn = record.lastTurn;
    }
    normalizedEntries.push([key, normalized]);
  }

  return Object.fromEntries(normalizedEntries);
}

export function getKitRecipe(bag) {
  let remaining = 3;
  const nextEntries = [];
  const consumed = [];
  const normalizedBag = normalizeExpeditionMaterials(bag);

  for (const [name, count] of Object.entries(normalizedBag)) {
    // Only the authored faction and three special-city materials are valid crafting ingredients.
    // Unknown legacy inventory entries are preserved but never silently consumed.
    const spendable = EXPEDITION_MATERIALS.has(name);
    const spent = spendable ? Math.min(count, remaining) : 0;
    if (spent > 0) consumed.push({ name, amount: spent });
    if (count - spent > 0) nextEntries.push([name, count - spent]);
    remaining = Math.max(0, remaining - spent);
  }

  return { nextBag: Object.fromEntries(nextEntries), consumed, remaining };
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
    || (pending.faction !== undefined && pending.faction !== map.faction)
    || typeof pending.zone !== "string" || !pending.zone.trim()
    || pending.material !== expectedMaterial
    || !validPosition
    || !Number.isInteger(pending.turn) || pending.turn < 1
    || !Number.isInteger(saved?.expeditionTurn) || saved.expeditionTurn !== pending.turn
    || !validDiscovery) return null;

  return {
    city: map.city,
    faction: map.faction,
    zone: pending.zone,
    material: expectedMaterial,
    mapId: map.id,
    playerPosition: { x: position.x, y: position.y },
    turn: pending.turn,
  };
}

function normalizeJournalText(value, fallback, maxLength) {
  return typeof value === "string" && value.trim()
    ? value.slice(0, maxLength)
    : fallback;
}

/**
 * Convert legacy or malformed saved journal rows into render-safe plain records.
 * The journal renders these fields directly, so object/array values must never
 * be allowed through as React children.
 */
export function normalizeExpeditionLog(entries, limit = 24) {
  const safeLimit = Number.isInteger(limit) && limit >= 0 ? limit : 24;
  if (!Array.isArray(entries) || safeLimit === 0) return [];

  return entries
    .filter((entry) => entry
      && typeof entry === "object"
      && !Array.isArray(entry)
      && typeof entry.action === "string"
      && entry.action.trim())
    .slice(0, safeLimit)
    .map((entry) => ({
      turn: Number.isInteger(entry.turn) && entry.turn > 0 ? entry.turn : 1,
      city: normalizeJournalText(entry.city, "Luogo sconosciuto", 48),
      zone: normalizeJournalText(entry.zone, "Zona sconosciuta", 64),
      action: normalizeJournalText(entry.action, "Azione registrata", 64),
      detail: typeof entry.detail === "string" ? entry.detail.slice(0, 240) : "",
      ...(Number.isInteger(entry.actionsRemaining)
        && entry.actionsRemaining >= 0
        && entry.actionsRemaining <= 3
        ? { actionsRemaining: entry.actionsRemaining }
        : {}),
      ...(Number.isFinite(entry.createdAt) && entry.createdAt > 0
        ? { createdAt: entry.createdAt }
        : {}),
    }));
}

export function prependExpeditionLog(entries, entry, limit = 24) {
  const safeLimit = Number.isInteger(limit) && limit >= 0 ? limit : 24;
  if (safeLimit === 0) return [];
  const previous = normalizeExpeditionLog(entries, safeLimit);
  const safeEntry = normalizeExpeditionLog([entry], 1)[0];
  return safeEntry ? [safeEntry, ...previous].slice(0, safeLimit) : previous;
}


export function advanceExpeditionClock(currentTime, elapsedHours) {
  if (!Number.isFinite(currentTime) || !Number.isFinite(elapsedHours)) return null;
  const wrapped = (currentTime + elapsedHours) % 24;
  return wrapped < 0 ? wrapped + 24 : wrapped;
}

/**
 * Keep the React clock display in sync only when its visible minute changes.
 * The animation loop can continue using the full-precision ref every frame.
 */
export function hasExpeditionClockMinuteChanged(previousTime, nextTime) {
  if (!Number.isFinite(previousTime) || !Number.isFinite(nextTime)) return false;

  const minuteOfDay = (time) => {
    const normalized = ((time % 24) + 24) % 24;
    return Math.floor(normalized * 60);
  };

  return minuteOfDay(previousTime) !== minuteOfDay(nextTime);
}
