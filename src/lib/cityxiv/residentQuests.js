import { EXPEDITION_MATERIAL_BY_FACTION } from "./expeditionResources.js";

export const RESIDENT_QUEST_MATERIAL_BY_FACTION = Object.freeze({
  ...EXPEDITION_MATERIAL_BY_FACTION,
  Lumequieto: "Lanterne",
  Arabnite: "Caramelle",
  Amaro: "Chicchi",
});

export const RESIDENT_QUEST_TARGET = 3;

const RESIDENT_QUEST_COPY = Object.freeze({
  Natura: Object.freeze({
    title: "Una cura per le radici",
    request: "Elda sta preparando un rimedio per le radici più giovani del Grande Seme. Le servono 3 Germogli freschi, raccolti senza strappare le piante.",
    completion: "Le radici hanno ripreso colore. «La foresta ricorda chi si prende cura di lei».",
  }),
  Demone: Object.freeze({
    title: "La forgia non deve spegnersi",
    request: "Ruga vuole riaccendere la piccola forgia del quartiere. Porta 3 Braci: non servono fiamme più alte, ma un calore costante.",
    completion: "La forgia torna a pulsare, temprata tra le ceneri. «Il coraggio è anche saper custodire una scintilla».",
  }),
  Robot: Object.freeze({
    title: "Memoria da riparare",
    request: "Bit sta ricostruendo un terminale che conserva i ricordi donati dagli abitanti. Recupera 3 Circuiti per rimetterlo in funzione.",
    completion: "Il terminale si illumina e restituisce alla piazza una voce dimenticata. «Errore corretto. Fiducia aggiornata».",
  }),
  Nuvola: Object.freeze({
    title: "Una vela per il ritorno",
    request: "Cirra deve riparare la vela di un piccolo osservatorio. Raccogli 3 Filamenti: ogni filo deve reggere anche quando cambia il vento.",
    completion: "La vela riprende a gonfiarsi e indica una corrente sicura.",
  }),
  Umano: Object.freeze({
    title: "La bacheca dei viandanti",
    request: "Mira sta preparando un punto di ristoro per chi arriva a Crocevia. Servono 3 Relitti riutilizzabili per costruire un riparo.",
    completion: "Il riparo è pronto e la bacheca torna a riempirsi di messaggi. «Un favore ben fatto apre altre strade».",
  }),
  Luce: Object.freeze({
    title: "Lanterne per il sentiero",
    request: "Aurelia vuole riaccendere una lanterna che guida chi attraversa Auroria al tramonto. Porta 3 Cristalli per alimentarla.",
    completion: "La lanterna proietta una luce quieta sul sentiero, perché nessuno debba viaggiare al buio.",
  }),
  Dolce: Object.freeze({
    title: "La serra condivisa",
    request: "Miel sta preparando una nuova serra per il quartiere. Raccogli 3 Zuccheri cristallini: serviranno a rinforzare i vetri senza chiudere il giardino.",
    completion: "La serra si apre alla luce e i primi fiori canditi sbocciano.",
  }),
  Marino: Object.freeze({
    title: "Il richiamo del faro",
    request: "Nerio deve accordare il faro prima che torni l'alta marea. Porta 3 Conchiglie: il loro suono guiderà le barche tra gli scogli.",
    completion: "Il faro risponde alla marea con un suono limpido. «Ogni corrente lascia una traccia».",
  }),
  Orso: Object.freeze({
    title: "Un rifugio per tutti",
    request: "Bruma sta rinforzando un rifugio aperto a ogni viandante. Servono 3 Pelli per isolare l'ingresso dal vento della montagna.",
    completion: "Il rifugio è caldo e pronto ad accogliere chi arriverà. «La forza serve a non lasciare indietro nessuno».",
  }),
  Mago: Object.freeze({
    title: "Il sigillo incompleto",
    request: "Merl ha trovato una formula che protegge l'Archivio Impossibile, ma il sigillo è incompleto. Porta 3 Rune per terminarlo.",
    completion: "Il sigillo si chiude senza imprigionare la conoscenza. «Una risposta vale solo se lascia spazio a nuove domande».",
  }),
  Salato: Object.freeze({
    title: "Il ponte di cristallo",
    request: "Saleh sta consolidando un passaggio tra le distese saline. Raccogli 3 Sale compatto per rendere stabile il tratto più fragile.",
    completion: "Il ponte riflette il cielo e il passaggio è di nuovo sicuro.",
  }),
  Lumequieto: Object.freeze({
    title: "Le lanterne del ritorno",
    request: "Il Custode delle Lanterne vuole riaccendere i segnavia del Bosco dei Sussurri. Recupera 3 Lanterne integre: ogni luce deve guidare anche chi viaggia da solo.",
    completion: "Le lanterne tornano a brillare lungo il sentiero. «Ora chiunque potrà trovare la strada di casa».",
  }),
  Arabnite: Object.freeze({
    title: "Una scorta per il bazar",
    request: "Adli deve preparare una nuova scorta per le bancarelle. Raccogli 3 Caramelle del bazar: non tutte sono dolci, alcune custodiscono piccoli ricordi.",
    completion: "Le bancarelle riaprono e il bazar si riempie di colori. «Una buona merce vale di più quando porta con sé una storia».",
  }),
  Amaro: Object.freeze({
    title: "La prima tostatura",
    request: "Bibito sta preparando una miscela speciale per la torrefazione di Amargenta. Porta 3 Chicchi maturi, scelti dalle serre senza danneggiare le piante.",
    completion: "La torrefazione diffonde un nuovo aroma per tutta la città. «Il raccolto migliore nasce dalla pazienza».",
  }),
});

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = (value) => !!value && typeof value === "object" && !Array.isArray(value);

function findCity(cityId, availableCities) {
  if (typeof cityId !== "string" || !Array.isArray(availableCities)) return null;
  return availableCities.find((city) => city?.id === cityId) || null;
}

export function getResidentQuestCopy(faction) {
  if (!hasOwn(RESIDENT_QUEST_COPY, faction)) return null;
  return { ...RESIDENT_QUEST_COPY[faction] };
}

/**
 * Restore only one-time resident requests belonging to the fourteen authored cities.
 * Progress is stored separately from the material bag, so crafting cannot erase it.
 */
export function normalizeResidentQuests(saved, availableCities = []) {
  if (!isRecord(saved) || !Array.isArray(availableCities)) return {};

  const validCities = new Map(availableCities
    .filter((city) => city && typeof city.id === "string" && hasOwn(RESIDENT_QUEST_MATERIAL_BY_FACTION, city.faction))
    .map((city) => [city.id, city]));
  const entries = [];

  for (const [cityId, record] of Object.entries(saved)) {
    const city = validCities.get(cityId);
    if (!city || !isRecord(record)) continue;

    const material = RESIDENT_QUEST_MATERIAL_BY_FACTION[city.faction];
    if (record.material !== material) continue;
    if (record.status !== "accepted" && record.status !== "completed") continue;
    if (!Number.isInteger(record.progress) || record.progress < 0 || record.progress > RESIDENT_QUEST_TARGET) continue;
    if (record.status === "completed" && record.progress !== RESIDENT_QUEST_TARGET) continue;

    entries.push([cityId, {
      status: record.status,
      progress: record.progress,
      material,
    }]);
  }

  return Object.fromEntries(entries);
}

export function getResidentQuestView(quests, cityId, faction) {
  const material = hasOwn(RESIDENT_QUEST_MATERIAL_BY_FACTION, faction)
    ? RESIDENT_QUEST_MATERIAL_BY_FACTION[faction]
    : null;
  if (!material) return { status: "unavailable", progress: 0, target: RESIDENT_QUEST_TARGET, material: null };

  const record = isRecord(quests) && hasOwn(quests, cityId) ? quests[cityId] : null;
  if (!isRecord(record) || record.material !== material
    || (record.status !== "accepted" && record.status !== "completed")
    || !Number.isInteger(record.progress)
    || record.progress < 0 || record.progress > RESIDENT_QUEST_TARGET) {
    return { status: "available", progress: 0, target: RESIDENT_QUEST_TARGET, material };
  }

  if (record.status === "completed") {
    if (record.progress !== RESIDENT_QUEST_TARGET) {
      return { status: "available", progress: 0, target: RESIDENT_QUEST_TARGET, material };
    }
    return { status: "completed", progress: RESIDENT_QUEST_TARGET, target: RESIDENT_QUEST_TARGET, material };
  }

  return {
    status: record.progress >= RESIDENT_QUEST_TARGET ? "ready" : "accepted",
    progress: record.progress,
    target: RESIDENT_QUEST_TARGET,
    material,
  };
}

export function acceptResidentQuest(quests, cityId, faction, availableCities = []) {
  const city = findCity(cityId, availableCities);
  if (!city || city.faction !== faction || !hasOwn(RESIDENT_QUEST_MATERIAL_BY_FACTION, faction)) return null;

  const normalized = normalizeResidentQuests(quests, availableCities);
  if (hasOwn(normalized, cityId)) return null;

  return {
    ...normalized,
    [cityId]: {
      status: "accepted",
      progress: 0,
      material: RESIDENT_QUEST_MATERIAL_BY_FACTION[faction],
    },
  };
}

/**
 * Add only newly earned materials from the matching city to its active request.
 * The request counter is independent of inventory consumption and is capped at 3.
 */
export function advanceResidentQuest(quests, cityId, faction, material, amount, availableCities = []) {
  const city = findCity(cityId, availableCities);
  if (!city || city.faction !== faction || !hasOwn(RESIDENT_QUEST_MATERIAL_BY_FACTION, faction)
    || material !== RESIDENT_QUEST_MATERIAL_BY_FACTION[faction]) return null;
  if (!Number.isInteger(amount) || amount <= 0) return null;

  const normalized = normalizeResidentQuests(quests, availableCities);
  const view = getResidentQuestView(normalized, cityId, faction);
  if (view.status !== "accepted") return null;

  const progress = Math.min(RESIDENT_QUEST_TARGET, view.progress + amount);
  const gained = progress - view.progress;
  if (gained <= 0) return null;

  return {
    quests: {
      ...normalized,
      [cityId]: { status: "accepted", progress, material: view.material },
    },
    gained,
    progress,
    ready: progress >= RESIDENT_QUEST_TARGET,
  };
}

export function completeResidentQuest(quests, cityId, availableCities = []) {
  const normalized = normalizeResidentQuests(quests, availableCities);
  const record = normalized[cityId];
  if (!record || record.status !== "accepted" || record.progress < RESIDENT_QUEST_TARGET) return null;

  return {
    ...normalized,
    [cityId]: {
      status: "completed",
      progress: RESIDENT_QUEST_TARGET,
      material: record.material,
    },
  };
}


export const RESIDENT_QUEST_CITY_FACTIONS = Object.freeze({
  demone:"Demone",robot:"Robot",natura:"Natura",nuvola:"Nuvola",umano:"Umano",
  luce:"Luce",dolce:"Dolce",marino:"Marino",orso:"Orso",mago:"Mago",salato:"Salato",
  lumequieto:"Lumequieto",arabnite:"Arabnite",amargenta:"Amaro",
});
export const STANDARD_RESIDENT_QUEST_CITY_IDS=Object.freeze([
  "demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato",
]);
export const RESIDENT_QUEST_CITY_IDS=Object.freeze(Object.keys(RESIDENT_QUEST_CITY_FACTIONS));
const RESIDENT_QUEST_RESOURCE_POSITIONS=Object.freeze([
  Object.freeze({x:-14,z:-18}),Object.freeze({x:14,z:-18}),Object.freeze({x:-14,z:6}),
]);
const RESIDENT_QUEST_RESOURCE_LABELS=Object.freeze({
  Germogli:"Germoglio",Braci:"Brace",Circuiti:"Circuito",Filamenti:"Filamento",
  Relitti:"Relitto",Cristalli:"Cristallo",Zuccheri:"Zucchero cristallino",
  Conchiglie:"Conchiglia",Pelli:"Pelle",Rune:"Runa",Sale:"Sale compatto",
  Lanterne:"Lanterna",Caramelle:"Caramella",Chicchi:"Chicco di caffè",
});
export function getResidentQuestResourceNodes(cityId,faction){
  if(!hasOwn(RESIDENT_QUEST_CITY_FACTIONS,cityId)||RESIDENT_QUEST_CITY_FACTIONS[cityId]!==faction||!hasOwn(RESIDENT_QUEST_MATERIAL_BY_FACTION,faction))return [];
  const material=RESIDENT_QUEST_MATERIAL_BY_FACTION[faction],label=RESIDENT_QUEST_RESOURCE_LABELS[material]||material;
  return RESIDENT_QUEST_RESOURCE_POSITIONS.map((position,index)=>Object.freeze({
    id:cityId+"-resource-"+String(index+1).padStart(2,"0"),cityId,faction,material,
    name:label+" "+(index+1),position:Object.freeze({...position}),
  }));
}
export function getResidentQuestReward(fieldKits){
  if(!Number.isInteger(fieldKits)||fieldKits<0||fieldKits>3)return null;
  return fieldKits<3?{type:"field-kit",fieldKits:fieldKits+1,materialBonus:0}:{type:"materials",fieldKits:3,materialBonus:3};
}
