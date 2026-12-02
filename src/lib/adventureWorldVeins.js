import { EXPEDITION_MATERIAL_BY_FACTION } from "./cityxiv/expeditionResources.js";
import { RESIDENT_QUEST_CITY_FACTIONS } from "./cityxiv/residentQuests.js";

export const ADVENTURE_WORLD_VEIN_ZONE_IDS = Object.freeze(["prato", "bosco", "monti", "valle"]);

const VEIN_ZONES = Object.freeze([
  Object.freeze({ id:"prato", name:"Prato dei Sogni", position:Object.freeze({x:-15.5,z:13}) }),
  Object.freeze({ id:"bosco", name:"Bosco delle Ombre", position:Object.freeze({x:-15.5,z:-35}) }),
  Object.freeze({ id:"monti", name:"Monti di Cenere", position:Object.freeze({x:15.5,z:-35}) }),
  Object.freeze({ id:"valle", name:"Valle Dorata", position:Object.freeze({x:15.5,z:13}) }),
]);

// The three authored clues are ported verbatim from the original Avventura.jsx.
const VEIN_CLUES_BY_FACTION = Object.freeze({
  Demone:Object.freeze([
    "Le braci seguono una linea che sembra indicare un sentiero secondario.",
    "Una pietra annerita conserva un simbolo lasciato da viandanti.",
    "Il calore cambia vicino a una fenditura: il terreno racconta un passaggio.",
  ]),
  Robot:Object.freeze([
    "Un segnale intermittente proviene da un circuito sepolto.",
    "Le incisioni seguono una sequenza che non coincide con i normali tracciati.",
    "Un residuo metallico suggerisce che qualcuno abbia riparato qui un dispositivo.",
  ]),
  Natura:Object.freeze([
    "Le radici convergono verso una piccola radura nascosta.",
    "Un seme raro è caduto vicino a una traccia di animali.",
    "Il muschio forma una freccia naturale verso un passaggio poco battuto.",
  ]),
  Nuvola:Object.freeze([
    "Le correnti lasciano una scia che indica un punto più alto.",
    "Una piuma sospesa sembra provenire da un nido lontano.",
    "Il vento porta un suono breve: qualcuno ha attraversato questa zona.",
  ]),
  Umano:Object.freeze([
    "Un vecchio cartello riporta una nota lasciata da un viandante.",
    "Piccole impronte conducono verso una strada dimenticata.",
    "Un oggetto smarrito racconta che qualcuno si è fermato qui di recente.",
  ]),
  Luce:Object.freeze([
    "Una rifrazione illumina un segno nascosto sulla pietra.",
    "La polvere brillante forma un breve percorso da seguire.",
    "Un riflesso rivela una nicchia che prima sembrava vuota.",
  ]),
  Dolce:Object.freeze([
    "Un aroma conduce a una pianta dai frutti insoliti.",
    "Piccole tracce di zucchero indicano una sosta recente.",
    "Un petalo candito è rimasto incastrato tra due pietre.",
  ]),
  Marino:Object.freeze([
    "Una conchiglia indica il livello raggiunto da una marea passata.",
    "La corrente ha depositato un frammento di corallo insolito.",
    "Le increspature mostrano un varco tra le rocce.",
  ]),
  Orso:Object.freeze([
    "Graffi antichi sulla corteccia segnano un confine del branco.",
    "Una pietra spostata rivela tracce di una tana non lontana.",
    "Un sentiero di impronte attraversa il terreno senza interrompersi.",
  ]),
  Mago:Object.freeze([
    "Una runa incompleta suggerisce una formula da ricostruire.",
    "La polvere arcana si concentra intorno a un punto preciso.",
    "Un frammento di pergamena contiene un simbolo ancora leggibile.",
  ]),
  Salato:Object.freeze([
    "I cristalli si depositano secondo una forma insolita.",
    "Una vena di salgemma cambia colore vicino a una cavità.",
    "Un piccolo fossile è affiorato dopo il passaggio del vento.",
  ]),
});

const hasOwn=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);

export function getAdventureWorldVeinNodes(cityId,faction){
  if(!hasOwn(RESIDENT_QUEST_CITY_FACTIONS,cityId)
    ||RESIDENT_QUEST_CITY_FACTIONS[cityId]!==faction
    ||!hasOwn(EXPEDITION_MATERIAL_BY_FACTION,faction))return [];
  const material=EXPEDITION_MATERIAL_BY_FACTION[faction];
  return VEIN_ZONES.map(zone=>Object.freeze({
    id:cityId+"-vein-"+zone.id,cityId,faction,material,
    zoneId:zone.id,zoneName:zone.name,name:"Vena nascosta · "+zone.name,
    position:Object.freeze({...zone.position}),
  }));
}

export function getAdventureWorldVeinClue(faction,clueIndex){
  if(!hasOwn(VEIN_CLUES_BY_FACTION,faction)||!Number.isInteger(clueIndex)||clueIndex<1||clueIndex>3)return null;
  return VEIN_CLUES_BY_FACTION[faction][clueIndex-1]||null;
}

export function getAdventureWorldVeinZoneName(zoneId){
  return VEIN_ZONES.find(zone=>zone.id===zoneId)?.name||null;
}
