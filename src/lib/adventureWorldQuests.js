const QUESTS = Object.freeze({
  natura: Object.freeze({cityId:"natura",faction:"Natura",giver:"Elda",material:"Germogli",title:"Una cura per le radici",request:"Elda sta preparando un rimedio per le radici più giovani del Grande Seme. Le servono 3 Germogli freschi, raccolti senza strappare le piante.",completion:"Le radici hanno ripreso colore. «La foresta ricorda chi si prende cura di lei»."}),
  demone: Object.freeze({cityId:"demone",faction:"Demone",giver:"Ruga",material:"Braci",title:"La forgia non deve spegnersi",request:"Ruga vuole riaccendere la piccola forgia del quartiere. Porta 3 Braci: non servono fiamme più alte, ma un calore costante.",completion:"La forgia torna a pulsare, temprata tra le ceneri. «Il coraggio è anche saper custodire una scintilla»."}),
  robot: Object.freeze({cityId:"robot",faction:"Robot",giver:"Bit",material:"Circuiti",title:"Memoria da riparare",request:"Bit sta ricostruendo un terminale che conserva i ricordi donati dagli abitanti. Recupera 3 Circuiti per rimetterlo in funzione.",completion:"Il terminale si illumina e restituisce alla piazza una voce dimenticata. «Errore corretto. Fiducia aggiornata»."}),
  nuvola: Object.freeze({cityId:"nuvola",faction:"Nuvola",giver:"Cirra",material:"Filamenti",title:"Una vela per il ritorno",request:"Cirra deve riparare la vela di un piccolo osservatorio. Raccogli 3 Filamenti: ogni filo deve reggere anche quando cambia il vento.",completion:"La vela riprende a gonfiarsi e indica una corrente sicura."}),
  umano: Object.freeze({cityId:"umano",faction:"Umano",giver:"Mira",material:"Relitti",title:"La bacheca dei viandanti",request:"Mira sta preparando un punto di ristoro per chi arriva a Crocevia. Servono 3 Relitti riutilizzabili per costruire un riparo.",completion:"Il riparo è pronto e la bacheca torna a riempirsi di messaggi. «Un favore ben fatto apre altre strade»."}),
  luce: Object.freeze({cityId:"luce",faction:"Luce",giver:"Aurelia",material:"Cristalli",title:"Lanterne per il sentiero",request:"Aurelia vuole riaccendere una lanterna che guida chi attraversa Auroria al tramonto. Porta 3 Cristalli per alimentarla.",completion:"La lanterna proietta una luce quieta sul sentiero, perché nessuno debba viaggiare al buio."}),
  dolce: Object.freeze({cityId:"dolce",faction:"Dolce",giver:"Miel",material:"Zuccheri",title:"La serra condivisa",request:"Miel sta preparando una nuova serra per il quartiere. Raccogli 3 Zuccheri cristallini: serviranno a rinforzare i vetri senza chiudere il giardino.",completion:"La serra si apre alla luce e i primi fiori canditi sbocciano."}),
  marino: Object.freeze({cityId:"marino",faction:"Marino",giver:"Nerio",material:"Conchiglie",title:"Il richiamo del faro",request:"Nerio deve accordare il faro prima che torni l'alta marea. Porta 3 Conchiglie: il loro suono guiderà le barche tra gli scogli.",completion:"Il faro risponde alla marea con un suono limpido. «Ogni corrente lascia una traccia»."}),
  orso: Object.freeze({cityId:"orso",faction:"Orso",giver:"Bruma",material:"Pelli",title:"Un rifugio per tutti",request:"Bruma sta rinforzando un rifugio aperto a ogni viandante. Servono 3 Pelli per isolare l'ingresso dal vento della montagna.",completion:"Il rifugio è caldo e pronto ad accogliere chi arriverà. «La forza serve a non lasciare indietro nessuno»."}),
  mago: Object.freeze({cityId:"mago",faction:"Mago",giver:"Merl",material:"Rune",title:"Il sigillo incompleto",request:"Merl ha trovato una formula che protegge l'Archivio Impossibile, ma il sigillo è incompleto. Porta 3 Rune per terminarlo.",completion:"Il sigillo si chiude senza imprigionare la conoscenza. «Una risposta vale solo se lascia spazio a nuove domande»."}),
  salato: Object.freeze({cityId:"salato",faction:"Salato",giver:"Saleh",material:"Sale",title:"Il ponte di cristallo",request:"Saleh sta consolidando un passaggio tra le distese saline. Raccogli 3 Sale compatto per rendere stabile il tratto più fragile.",completion:"Il ponte riflette il cielo e il passaggio è di nuovo sicuro."}),
});
const MATERIALS=Object.freeze(["Germogli","Braci","Circuiti","Filamenti","Relitti","Cristalli","Zuccheri","Conchiglie","Pelli","Rune","Sale"]);
const SOURCE_SUFFIXES=Object.freeze(["01","02","03","04","05"]);
const hasOwn=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const isRecord=(value)=>!!value&&typeof value==="object"&&!Array.isArray(value);
export const ADVENTURE_WORLD_RESIDENT_CITY_IDS=Object.freeze(Object.keys(QUESTS));
export const ADVENTURE_WORLD_RESOURCE_NODE_COUNT=SOURCE_SUFFIXES.length;
export const ADVENTURE_WORLD_RESIDENT_QUEST_TARGET=3;
export function getAdventureResidentQuest(cityId){if(typeof cityId!=="string"||!hasOwn(QUESTS,cityId))return null;return {...QUESTS[cityId]};}
export function getAdventureWorldResourceSourceIds(cityId){if(typeof cityId!=="string"||!hasOwn(QUESTS,cityId))return [];return SOURCE_SUFFIXES.map(suffix=>cityId+"-vein-"+suffix);}
export function normalizeAdventureWorldProgression(saved){
  const source=isRecord(saved)?saved:{},rawQuests=isRecord(source.resident_quests)?source.resident_quests:{},questEntries=[];
  for(const [cityId,record] of Object.entries(rawQuests)){
    if(!hasOwn(QUESTS,cityId))continue;
    const spec=QUESTS[cityId];
    if(!isRecord(record)||record.material!==spec.material)continue;
    if(record.status!=="accepted"&&record.status!=="completed")continue;
    if(!Number.isInteger(record.progress)||record.progress<0||record.progress>3)continue;
    if(record.status==="completed"&&record.progress!==3)continue;
    questEntries.push([cityId,{status:record.status,progress:record.progress,material:spec.material}]);
  }
  const rawMaterials=isRecord(source.materials)?source.materials:{},materialEntries=[];
  for(const material of MATERIALS){
    const rawCount=rawMaterials[material],count=typeof rawCount==="number"||(typeof rawCount==="string"&&rawCount.trim())?Number(rawCount):Number.NaN;
    if(!Number.isFinite(count)||count<0)continue;
    const safeCount=Math.min(9999,Math.floor(count));
    if(safeCount>0)materialEntries.push([material,safeCount]);
  }
  const rawSources=isRecord(source.collected_sources)?source.collected_sources:{},sourceEntries=[];
  for(const cityId of ADVENTURE_WORLD_RESIDENT_CITY_IDS){
    const allowed=new Set(getAdventureWorldResourceSourceIds(cityId)),values=Array.isArray(rawSources[cityId])?rawSources[cityId]:[];
    const unique=[...new Set(values.filter(value=>typeof value==="string"&&allowed.has(value)))];
    if(unique.length)sourceEntries.push([cityId,unique]);
  }
  const fieldKits=Number.isInteger(source.field_kits)?Math.max(0,Math.min(3,source.field_kits)):0;
  const revision=Number.isInteger(source.revision)?Math.max(0,Math.min(1000000000,source.revision)):0;
  return {schema_version:1,revision,resident_quests:Object.fromEntries(questEntries),materials:Object.fromEntries(materialEntries),field_kits:fieldKits,collected_sources:Object.fromEntries(sourceEntries)};
}
export function getAdventureResidentQuestView(progression,cityId){
  const spec=getAdventureResidentQuest(cityId);
  if(!spec)return {status:"unavailable",progress:0,target:3,material:null,materialCount:0,fieldKits:0};
  const normalized=normalizeAdventureWorldProgression(progression),record=normalized.resident_quests[cityId];
  if(!record)return {status:"available",progress:0,target:3,material:spec.material,materialCount:normalized.materials[spec.material]||0,fieldKits:normalized.field_kits};
  return {status:record.status==="completed"?"completed":record.progress>=3?"ready":"accepted",progress:record.progress,target:3,material:spec.material,materialCount:normalized.materials[spec.material]||0,fieldKits:normalized.field_kits};
}
export function getAdventureWorldCollectedResourceIds(progression,cityId){const normalized=normalizeAdventureWorldProgression(progression);return [...(normalized.collected_sources[cityId]||[])];}
export function getAdventureWorldMaterialTotal(progression){const normalized=normalizeAdventureWorldProgression(progression);return Object.values(normalized.materials).reduce((total,count)=>total+count,0);}
export function canCraftAdventureWorldFieldKit(progression){const normalized=normalizeAdventureWorldProgression(progression);return normalized.field_kits<3&&getAdventureWorldMaterialTotal(normalized)>=3;}
