/**
 * Catalogo canonico delle abilità attive già presenti nel prototipo 3D.
 *
 * Non assegna abilità fittizie al resto del roster: i personaggi non ancora
 * mappati restano esplicitamente in backlog finché il loro comportamento
 * non viene verificato nel codice o nel design di gioco.
 */
export const ADVENTURE_WORLD_ABILITIES = Object.freeze({
  talpitrippa: Object.freeze({
    id: "dig",
    name: "Scavo",
    icon: "⛏",
    label: "SCAVA",
    activation: "F",
    world: "Amargenta",
    behavior: "Scava una buca nel terreno davanti a sé.",
  }),
  ripple: Object.freeze({
    id: "fishing",
    name: "Pesca",
    icon: "🎣",
    label: "PESCA",
    activation: "F",
    world: "Amargenta",
    behavior: "Vicino all'acqua pesca un pesce e lo aggiunge all'inventario.",
  }),
  "moci-moci": Object.freeze({
    id: "climb",
    name: "Arrampicata",
    icon: "🧗",
    label: "SCALA",
    activation: "F",
    hold: "W",
    world: "Amargenta",
    behavior: "Si aggrappa a una parete scalabile e la risale tenendo W.",
  }),
  piocino: Object.freeze({
    id: "flight",
    name: "Volo",
    icon: "🪽",
    label: "VOLA",
    activation: "F",
    hold: "Spazio",
    world: "Amargenta",
    behavior: "Prende quota e resta in volo tenendo premuto Spazio; può superare il fiume.",
  }),
  cervio: Object.freeze({
    id: "dune-dash",
    name: "Scatto delle Dune",
    icon: "💨",
    label: "CORRI",
    activation: "F",
    world: "Arabnite",
    behavior: "Scatta in avanti con una spinta di movimento.",
  }),
  gunvallo: Object.freeze({
    id: "candy-shot",
    name: "Sparo di caramelle",
    icon: "🍬",
    label: "SPARA",
    activation: "F",
    world: "Arabnite",
    behavior: "Spara una caramella: colpire un barattolo assegna una moneta del bazar.",
    rewardRpc: "sognatore_arabnite_claim_jar",
  }),
  rullino: Object.freeze({
    id: "skate",
    name: "Pattinata",
    icon: "⛸",
    label: "PATTINA",
    activation: "F",
    world: "Arabnite",
    behavior: "Sul ghiaccio accelera in curva; fuori dal ghiaccio esegue un salto pattinato.",
  }),
});

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

export function getAdventureWorldAbility(characterId) {
  if (typeof characterId !== "string" || !hasOwn(ADVENTURE_WORLD_ABILITIES, characterId)) {
    return null;
  }
  return ADVENTURE_WORLD_ABILITIES[characterId];
}

export function getAdventureWorldAbilityCoverage(roster) {
  const ids = Array.isArray(roster)
    ? [...new Set(roster.map((entry) => typeof entry?.id === "string" ? entry.id.trim() : "").filter((id) => id.length > 0))]
    : [];
  const implemented = ids.filter((id) => hasOwn(ADVENTURE_WORLD_ABILITIES, id));
  const pending = ids.filter((id) => !hasOwn(ADVENTURE_WORLD_ABILITIES, id));
  return Object.freeze({ total: ids.length, implemented: Object.freeze(implemented), pending: Object.freeze(pending), implementedCount: implemented.length, pendingCount: pending.length, coverage: ids.length ? implemented.length / ids.length : 0 });
}
