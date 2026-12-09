/**
 * Catalogo canonico delle abilità attive già presenti nel prototipo 3D.
 *
 * Le abilità sono utilizzabili in tutti i distretti. I requisiti ambientali
 * (acqua, pareti scalabili, ghiaccio, bersagli) restano parte del comportamento
 * della singola abilità e non costituiscono blocchi territoriali.
 */
export const ADVENTURE_WORLD_ABILITIES = Object.freeze({
  talpitrippa: Object.freeze({
    id: "dig",
    name: "Scavo",
    icon: "⛏",
    label: "SCAVA",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Scava una buca nel terreno davanti a sé.",
  }),
  ripple: Object.freeze({
    id: "fishing",
    name: "Pesca",
    icon: "🎣",
    label: "PESCA",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Vicino all'acqua pesca un pesce e lo aggiunge all'inventario.",
  }),
  "moci-moci": Object.freeze({
    id: "climb",
    name: "Adesione alle pareti",
    icon: "🧗",
    label: "ADERISCI",
    activation: "F",
    hold: "W",
    world: "Tutti i distretti",
    behavior: "Si appiccica alle pareti e le scala restando aderente alla superficie.",
  }),
  trix: Object.freeze({
    id: "glow",
    name: "Illuminazione",
    icon: "✨",
    label: "LUCE",
    activation: "Passiva",
    passive: true,
    world: "Tutti i distretti",
    behavior: "Emette continuamente una luce soffusa che illumina l'area circostante.",
  }),
  lumen: Object.freeze({
    id: "glow",
    name: "Illuminazione",
    icon: "✨",
    label: "LUCE",
    activation: "Passiva",
    passive: true,
    world: "Tutti i distretti",
    behavior: "Emette continuamente una luce soffusa che illumina l'area circostante.",
  }),
  sanlegno: Object.freeze({
    id: "flame-boost",
    name: "Fiamma viva",
    icon: "🔥",
    label: "ALIMENTA FIAMMA",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Accende le torce vicine e ravviva le fiamme di torce e bracieri.",
  }),
  cancucc: Object.freeze({
    id: "hare-dive",
    name: "Scatto del leprotto",
    icon: "🐇",
    label: "SCATTA E TUFFATI",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Corre con uno scatto rapidissimo e si lancia in un tuffo in avanti.",
  }),
  piocino: Object.freeze({
    id: "flight",
    name: "Volo",
    icon: "🪽",
    label: "VOLA",
    activation: "F",
    hold: "Spazio",
    world: "Tutti i distretti",
    behavior: "Prende quota e resta in volo tenendo premuto Spazio.",
  }),
  cervio: Object.freeze({
    id: "dune-dash",
    name: "Scatto",
    icon: "💨",
    label: "CORRI",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Scatta in avanti con una spinta di movimento.",
  }),
  gunvallo: Object.freeze({
    id: "candy-shot",
    name: "Sparo di caramelle",
    icon: "🍬",
    label: "SPARA",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Spara una caramella; colpire un barattolo del bazar assegna una moneta.",
    rewardRpc: "sognatore_arabnite_claim_jar",
  }),
  rullino: Object.freeze({
    id: "skate",
    name: "Pattinata",
    icon: "⛸",
    label: "PATTINA",
    activation: "F",
    world: "Tutti i distretti",
    behavior: "Pattina e accelera sul ghiaccio; fuori dal ghiaccio esegue un salto pattinato.",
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
