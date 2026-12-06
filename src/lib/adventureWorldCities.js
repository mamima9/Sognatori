import { ADVENTURE_CITY_SPECIALS } from "./adventureCitySpecials.js";
import { ROSTER_AVVENTURA, ROSTER_AMARGENTA, ROSTER_ARABNITE } from "./sognatoriData.js";

export const ADVENTURE_WORLD_CITY_IDS = Object.freeze([
  "lumequieto",
  "demone",
  "robot",
  "natura",
  "nuvola",
  "umano",
  "luce",
  "dolce",
  "marino",
  "orso",
  "mago",
  "salato",
  "arabnite",
  "amargenta",
]);

export const ADVENTURE_WORLD_CITY_BOUNDS=Object.freeze({minX:-18,maxX:18,minZ:-39,maxZ:18,legacyMaxZ:2});
export const ADVENTURE_WORLD_CITY_HOUSE_SPOTS=Object.freeze([
  Object.freeze([-10,-8]),Object.freeze([0,-11]),Object.freeze([10,-8]),
  Object.freeze([-10,1]),Object.freeze([10,1]),Object.freeze([0,9]),
]);
export const ADVENTURE_WORLD_CITY_OPTIONS = Object.freeze([
  { id: "lumequieto", city: "Lumequieto", faction: "Lumequieto", theme: "lantern-forest", biome: "forest", landmark: "lantern-square", areaA: "Piazza delle Lanterne", areaB: "Sentiero delle Lanterne", sky: "#91bde0", fog: "#91bde0", ground: "#5d914d", path: "#c7a779", accent: "#f6d58e", district: "Una piazza di lanterne, case di legno e sentieri che conducono al Bosco dei Sussurri." },
  { id: "demone", city: "Braciombra", faction: "Demone", theme: "ember-forge", biome: "lava", landmark: "first-spark-forge", areaA: "Piazza della Prima Scintilla", areaB: "Fornaci Rituali", sky: "#321f2a", fog: "#60333a", ground: "#382b31", path: "#9b5948", accent: "#ff9b59" },
  { id: "robot", city: "Ferrovia", faction: "Robot", theme: "circuit-citadel", biome: "circuit", landmark: "prime-core", areaA: "Piazza del Nucleo", areaB: "Binari Sospesi", sky: "#233b4b", fog: "#315b68", ground: "#40545b", path: "#9aaeb0", accent: "#7be0d3" },
  { id: "natura", city: "Verdelume", faction: "Natura", theme: "ancient-grove", biome: "forest", landmark: "great-seed", areaA: "Piazza del Grande Seme", areaB: "Radici Ancestrali", sky: "#547d68", fog: "#739b78", ground: "#315b3c", path: "#b7a276", accent: "#a9d879" },
  { id: "nuvola", city: "Altacielo", faction: "Nuvola", theme: "sky-terraces", biome: "cloud", landmark: "great-wind-bell", areaA: "Terrazza delle Correnti", areaB: "Osservatorio Celeste", sky: "#8ab4d6", fog: "#b6d2e7", ground: "#829eb0", path: "#d7e2e8", accent: "#f7fbff" },
  { id: "umano", city: "Crocevia", faction: "Umano", theme: "traveler-market", biome: "prairie", landmark: "possibility-theatre", areaA: "Piazza degli Undici", areaB: "Mercato dei Viandanti", sky: "#a9a18a", fog: "#b9ad91", ground: "#718052", path: "#c7a779", accent: "#f4d7a0" },
  { id: "luce", city: "Auroria", faction: "Luce", theme: "sun-mirrors", biome: "sun", landmark: "dawn-obelisk", areaA: "Piazza dell'Alba", areaB: "Giardino degli Specchi", sky: "#e5bd68", fog: "#f0d998", ground: "#a98b4d", path: "#e6cb91", accent: "#fff1ad" },
  { id: "dolce", city: "Zuccherìa", faction: "Dolce", theme: "sugar-gardens", biome: "candy", landmark: "sugar-heart-tree", areaA: "Piazza dei Confetti", areaB: "Giardini di Zucchero", sky: "#c88fae", fog: "#e6b8cf", ground: "#a66b87", path: "#f0c7d7", accent: "#ffe0ef" },
  { id: "marino", city: "Marequieto", faction: "Marino", theme: "tide-harbor", biome: "ocean", landmark: "tide-fountain", areaA: "Porto delle Maree", areaB: "Scogliere Coralline", sky: "#4b8fa8", fog: "#6bb7c0", ground: "#286078", path: "#c3b48e", accent: "#baf4e9" },
  { id: "orso", city: "Zannaforte", faction: "Orso", theme: "claw-highlands", biome: "mountain", landmark: "claw-monument", areaA: "Piazza degli Artigli", areaB: "Baluardo di Pietra", sky: "#9b8a73", fog: "#b9a17c", ground: "#66533d", path: "#c5a77d", accent: "#e7c48c" },
  { id: "mago", city: "Arcania", faction: "Mago", theme: "ether-arcana", biome: "arcane", landmark: "ether-gate", areaA: "Piazza dell'Etere", areaB: "Rovine Runiche", sky: "#514578", fog: "#70619b", ground: "#40375e", path: "#a99bc7", accent: "#e4d5ff" },
  { id: "salato", city: "Salmastra", faction: "Salato", theme: "salt-crystal", biome: "crystal", landmark: "salt-cathedral", areaA: "Piazza dei Cristalli", areaB: "Distese di Sale", sky: "#a6b8b6", fog: "#d2d8ca", ground: "#778b83", path: "#e1ddc8", accent: "#f3eedc" },
  { id: "arabnite", city: "Arabnite", faction: "Arabnite", theme: "desert-bazaar", biome: "desert", landmark: "arabnite-bazaar", areaA: "Bazar delle Caramelle", areaB: "Giardini delle Monete", sky: "#e2a35d", fog: "#d99b69", ground: "#9b613d", path: "#e4c18b", accent: "#ffcf7a", district: "Il bazar dei Sognatori: barattoli, caramelle, mercanti e ricompense da raccogliere." },
  { id: "amargenta", city: "Amargenta", faction: "Amaro", theme: "coffee-garden", biome: "coffee", landmark: "coffee-heart", areaA: "Piazza del Retrogusto", areaB: "Giardino del Retrogusto", sky: "#718d7c", fog: "#9eb5a5", ground: "#3d693d", path: "#c18a58", accent: "#d6a36a", district: "Borgo montano terrazzato, torrefazione, fontana-tazzina, serre e giardini segreti." },
]);

const EXTRA_CITY_SPECIALS = {
  lumequieto: [
    { id:"lumequieto-lantern-trail", name:"Viale delle Lanterne", x:-520, y:-360, type:"lanterns", dialogue:"Le lanterne segnano il primo viaggio di ogni Sognatore. Quando una si spegne, qualcuno deve riaccenderla." },
    { id:"lumequieto-wish-fountain", name:"Fontana dei Desideri", x:560, y:-360, type:"fountain", dialogue:"L'acqua riflette il desiderio più sincero di chi si ferma ad ascoltarla." },
    { id:"lumequieto-whisper-grove", name:"Bosco dei Sussurri", x:-560, y:390, type:"oak", dialogue:"Gli alberi ripetono soltanto le promesse che vale la pena mantenere." },
    { id:"lumequieto-rune-gate", name:"Porta delle Rune", x:560, y:390, type:"runes", dialogue:"Le rune si accendono quando la squadra ha raccolto gli indizi necessari." },
  ],
  arabnite: [
    { id:"arabnite-candy-bazaar", name:"Bazar delle Caramelle", x:-540, y:-390, type:"stall", dialogue:"Il bazar scambia caramelle, monete e bustine Default. Ogni mercante custodisce una piccola sorpresa." },
    { id:"arabnite-jar-gallery", name:"Galleria dei Barattoli", x:560, y:-390, type:"candy", dialogue:"Colpisci i barattoli con le caramelle di Gunvallo: ogni bersaglio centrato può restituire una moneta." },
    { id:"arabnite-coin-garden", name:"Giardino delle Monete", x:-560, y:390, type:"prism", dialogue:"Le monete raccolte qui alimentano gli scambi del bazar. Non lasciare indietro nessuna scintilla." },
    { id:"arabnite-secret-portal", name:"Portale del Bazar", x:560, y:390, type:"runes", dialogue:"Il portale conduce ai passaggi più nascosti di Arabnite." },
  ],
  amargenta: [
    { id:"amargenta-roastery", name:"Torrefazione del Retrogusto", x:-540, y:-390, type:"forge", dialogue:"Il caffè viene tostato lentamente. Ogni miscela custodisce un aroma diverso delle serre." },
    { id:"amargenta-cup-fountain", name:"Fontana a Tazzina", x:560, y:-390, type:"fountain", dialogue:"L'acqua scorre nella grande tazzina di pietra e rinfresca i giardini terrazzati." },
    { id:"amargenta-coffee-garden", name:"Giardino del Caffè", x:-560, y:390, type:"oak", dialogue:"Gli alberi del caffè crescono tra le serre e i sentieri sopra il fiume." },
    { id:"amargenta-hidden-lab", name:"Laboratorio Segreto", x:560, y:390, type:"crystal", dialogue:"Qui Bibito custodisce esperimenti e strumenti che non compaiono sulle mappe." },
  ],
};

const EXTRA_NPCS = {
  lumequieto: [
    ["Custode delle Lanterne", "Le lanterne si accendono quando qualcuno trova il coraggio di partire."],
    ["Guida del Bosco", "Il Bosco dei Sussurri custodisce sentieri che cambiano con il vento."],
    ["Cartografa", "Ogni città del mondo ha una strada che conduce fin qui."],
    ["Fioraia della Piazza", "Ogni fiore ricorda un desiderio affidato alle lanterne."],
    ["Apprendista Fabbro", "Le vecchie rune possono essere riparate soltanto con pazienza."],
    ["Guardiana della Fontana", "La fontana custodisce i messaggi lasciati dai viaggiatori."],
  ],
  arabnite: [
    ["Adli", "Benvenuto al bazar. Le bustine Default si aprono con le monete raccolte."],
    ["Brama", "Una moneta per ogni barattolo! Cerca i bersagli e prova a colpirli."],
    ["Trix", "I doppioni hanno ancora valore: portameli e ti darò una moneta."],
    ["Gunvallo", "Le mie caramelle sono precise. Mira ai barattoli e guarda cosa succede."],
    ["Lumen", "Le luci del bazar indicano i passaggi segreti."],
    ["Custode delle Bustine", "Registro ogni bustina che attraversa il bazar. Alcune contengono un ricordo, altre l'inizio di una nuova collezione."],
  ],
  amargenta: [
    ["Bibito", "Amargenta custodisce esperimenti, serre e storie che non troverai altrove."],
    ["Zibelle", "La fontana segna il cuore della città. La torrefazione non chiude mai."],
    ["Cardinero", "Mi prendo cura dei giardini e dei sentieri sopra il fiume."],
    ["Lattelo", "Il latte di Amargenta va conservato al fresco, lontano dalle serre."],
    ["Maestra Torrefattrice", "Ogni chicco ha un tempo preciso. Se anticipi la tostatura perdi l'aroma che racconta la sua serra."],
    ["Custode delle Serre", "Le serre alte custodiscono piante rare. Non raccolgo mai il primo frutto: lo lascio maturare per chi verrà dopo."],
  ],
};

export function createAdventureWorldCityCatalog(cities = [], lore = {}) {
  const byId = new Map((Array.isArray(cities) ? cities : []).map((city) => [city.id, city]));
  return ADVENTURE_WORLD_CITY_OPTIONS.map((option) => {
    const source = byId.get(option.id);
    const factionLore = lore?.[option.id] || {};
    const npcs = source
      ? (Array.isArray(factionLore.npcs) ? factionLore.npcs : []).map(([name, dialogue], index) => ({
          id: option.id + "-resident-" + index,
          name,
          dialogue,
        }))
      : (EXTRA_NPCS[option.id] || []).map(([name, dialogue], index) => ({
          id: option.id === "lumequieto" && index === 0 ? "lanternKeeper"
            : option.id === "lumequieto" && index === 1 ? "townGuide"
              : option.id + "-resident-" + index,
          name,
          dialogue,
        }));
    return Object.freeze({
      ...option,
      campaignX: source?.x ?? null,
      campaignY: source?.y ?? null,
      traveler: source?.traveler || (option.id === "amargenta" ? "Bibito" : ""),
      intro: source?.line || factionLore.lore || option.district || ("Esplora " + option.city + " e scopri i suoi segreti."),
      district: option.district || factionLore.district || ("Un quartiere costruito intorno a " + option.landmark + "."),
      leader: factionLore.leader || (option.id === "amargenta" ? "Bibito" : ""),
      leaderTitle: factionLore.title || "",
      lore: factionLore.lore || option.district || "",
      npcs: Object.freeze(npcs),
      specials: Object.freeze((ADVENTURE_CITY_SPECIALS[option.id] || EXTRA_CITY_SPECIALS[option.id] || []).map((item) => Object.freeze({ ...item }))),
      wildRoster: Object.freeze(option.id === "amargenta" ? ROSTER_AMARGENTA : option.id === "arabnite" ? ROSTER_ARABNITE : ROSTER_AVVENTURA.filter((sognatore) => (sognatore.tipo || sognatore.fazione) === option.faction)),
      leaderTeam: Object.freeze((() => {
        const roster = option.id === "amargenta" ? ROSTER_AMARGENTA : option.id === "arabnite" ? ROSTER_ARABNITE : ROSTER_AVVENTURA;
        const factionRoster = ["amargenta", "arabnite"].includes(option.id) ? roster : roster.filter((sognatore) => (sognatore.tipo || sognatore.fazione) === option.faction);
        const teamSize = option.faction === "Nuvola" ? 5 : 4;
        return factionRoster.length
          ? Array.from({ length: teamSize }, (_, index) => {
              const base = factionRoster[index % factionRoster.length];
              return { ...base, nome: base.nome, id: base.id + "-traveler-" + option.id + "-" + index, originalId: base.id };
            })
          : [];
      })()),
    });
  });
}

export function getAdventureWorldCity(catalogOrCityId, requestedCityId) {
  if (typeof catalogOrCityId === "string" && requestedCityId === undefined) {
    const normalizedId = normalizeAdventureWorldCityId(catalogOrCityId);
    return ADVENTURE_WORLD_CITY_OPTIONS.find((city) => city.id === normalizedId) || null;
  }
  if (Array.isArray(catalogOrCityId)) {
    const id = typeof requestedCityId === "string" ? requestedCityId : "";
    return catalogOrCityId.find((city) => city.id === id)
      || catalogOrCityId.find((city) => city.id === "lumequieto")
      || null;
  }
  const cityId = typeof catalogOrCityId === "string" && ADVENTURE_WORLD_CITY_IDS.includes(catalogOrCityId)
    ? catalogOrCityId
    : null;
  return cityId ? ADVENTURE_WORLD_CITY_OPTIONS.find((city) => city.id === cityId) || null : null;
}

export function normalizeAdventureWorldCityId(cityId) {
  return typeof cityId === "string" && ADVENTURE_WORLD_CITY_IDS.includes(cityId)
    ? cityId
    : "lumequieto";
}

export function getAdventureWorldCitySpawn(cityId) {
  normalizeAdventureWorldCityId(cityId);
  return Object.freeze({ x: 0, y: 0, z: 3, yaw: 0 });
}

