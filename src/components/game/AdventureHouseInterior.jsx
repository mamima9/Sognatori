import React, { useEffect, useRef, useState } from "react";
import { drawAdventureTraveler } from "@/lib/adventurePixelSprites";

const W=800,H=520;
const THEMES={
  Natura:{wall:"#263d32",floor:"#b6a77b",trim:"#e7d7a5",dark:"#493a2b",accent:"#78a85b",light:"#d8e6b0"},
  Robot:{wall:"#263b4b",floor:"#82999a",trim:"#c5e5df",dark:"#192d3c",accent:"#55b8bd",light:"#d8f4ec"},
  Demone:{wall:"#472d38",floor:"#a17b68",trim:"#f0c18b",dark:"#2d1d29",accent:"#c85a54",light:"#f5d6a5"},
  Nuvola:{wall:"#526780",floor:"#c1cbd0",trim:"#f2eee5",dark:"#35465b",accent:"#9fc5e5",light:"#f7f4ef"},
  Umano:{wall:"#674a3a",floor:"#c5a77c",trim:"#f0d9aa",dark:"#493126",accent:"#bd8053",light:"#f4e4c4"},
  Luce:{wall:"#786333",floor:"#ddc78c",trim:"#fff2c5",dark:"#514222",accent:"#e5c45d",light:"#fff8db"},
  Dolce:{wall:"#75536e",floor:"#d9b8c5",trim:"#ffe7ec",dark:"#50364e",accent:"#d98fbd",light:"#fff0f4"},
  Marino:{wall:"#28576a",floor:"#91c1bb",trim:"#d4f2e9",dark:"#173d54",accent:"#49a6b5",light:"#e2f8ef"},
  Orso:{wall:"#514032",floor:"#b99669",trim:"#ecd6a6",dark:"#342820",accent:"#b88b55",light:"#f0dfbb"},
  Mago:{wall:"#423858",floor:"#a99bc0",trim:"#e8ddf7",dark:"#2b2440",accent:"#a48bd8",light:"#f2eaff"},
  Salato:{wall:"#666d69",floor:"#d0cdbd",trim:"#f4ecd5",dark:"#424947",accent:"#aab6ae",light:"#f7f3e7"},
  Lumequieto:{wall:"#263d32",floor:"#b6a77b",trim:"#f2d89d",dark:"#3d3027",accent:"#e6b95d",light:"#f6e8bd"},
  Arabnite:{wall:"#5a3d55",floor:"#c49b67",trim:"#f4d18c",dark:"#33243a",accent:"#e68e5c",light:"#fff0c8"},
  Amaro:{wall:"#3b4d3e",floor:"#b68a63",trim:"#f1d4a0",dark:"#302d28",accent:"#77b78b",light:"#f5e5c3"}
};

const HOUSE_BOOK_LORE = {
  demone: {title:"Il Processo delle Sette Ombre",description:"Sette ombre raccontano verità diverse sulla stessa persona.",text:"Nel terzo inverno della Luna Rossa, una giudice chiamata Nemea fu incaricata di risolvere una disputa tra sette ombre che sostenevano di appartenere alla stessa persona. Nessuna ricordava il volto del proprietario, ma ognuna custodiva un suo gesto: una promessa, una bugia, una risata, un addio, un atto di pietà, una paura e un desiderio. Nemea ascoltò le sette testimonianze per sette notti e scoprì che nessuna era falsa. La sentenza fu incisa su una lastra senza nome: un individuo non è una sola versione di sé."},
  robot: {title:"Il Gioco che Nessuno Riuscì a Vincere",description:"Un gioco meccanico sfida logica e immaginazione.",text:"Un automa di nome P-13 inventò un gioco da tavolo con regole che cambiavano a ogni turno. I suoi compagni provarono a calcolare tutte le combinazioni, ma il gioco sembrava anticipare ogni strategia. Dopo anni di tentativi, una piccola unità disattivata mosse un pezzo senza seguire alcuna regola: lo fece per divertimento. P-13 dichiarò quella mossa perfettamente valida e smise di aggiornare il regolamento. Il manoscritto termina con una domanda: un gioco è completo quando non resta più nulla da prevedere, o quando qualcuno può ancora sorprenderci?"},
  natura: {title:"Il Bestiario delle Creature Invisibili",description:"Un'esploratrice cataloga creature invisibili attraverso le loro tracce.",text:"L'esploratrice Lethia dedicò la vita a catalogare animali che nessuno riusciva a vedere. Non erano fantasmi: si nascondevano nei cambiamenti minimi dell'ambiente. Una creatura viveva nel rumore delle foglie prima della pioggia, un'altra lasciava impronte soltanto sulla rugiada, una terza si nutriva dei profumi dimenticati. Lethia non riuscì mai a disegnarle con precisione, così lasciò descrizioni di suoni, odori e tracce. L'ultima scheda riguarda una presenza che compare quando qualcuno si ferma ad ascoltare senza cercare nulla."},
  nuvola: {title:"Il Cartografo che Mappava i Sogni",description:"Mappe di sogni sconosciuti conducono a un ponte misterioso.",text:"Ogni notte il cartografo Oriel disegnava su fogli sottilissimi i luoghi visitati durante il sonno. Le mappe non rappresentavano strade reali: indicavano distanze tra emozioni, ricordi e pensieri. Un giorno trovò lo stesso ponte in sogni appartenenti a persone che non si erano mai incontrate. Seguendone le variazioni, scoprì che il ponte appariva ogni volta che qualcuno stava per prendere una decisione difficile. Oriel non riuscì a stabilire dove conducesse; lasciò il centro della mappa vuoto, perché nessuno può conoscere in anticipo la scelta di un altro."},
  umano: {title:"La Locanda delle Cose Perdute",description:"Una locanda custodisce ciò che le persone perdono dentro di sé.",text:"In una locanda senza insegna, la proprietaria raccoglieva oggetti smarriti che non avevano valore economico: una parola mai pronunciata, il coraggio di chiedere scusa, il ricordo di una voce, la curiosità dell'infanzia. Chi entrava poteva riprendere un solo oggetto, ma doveva raccontare come pensava di averlo perduto. Molti se ne andavano a mani vuote; altri lasciavano qualcosa di proprio per aiutare uno sconosciuto. Dopo la scomparsa della locandiera, il registro continuò ad aggiornarsi da solo, con nomi di persone che non erano ancora nate."},
  luce: {title:"Il Processo al Sole",description:"Una città processa il Sole e scopre che la luce è responsabilità condivisa.",text:"Nel manoscritto si racconta di una città che portò il Sole davanti a un tribunale perché aveva illuminato ogni strada tranne quella di un villaggio remoto. I testimoni descrissero raccolti perduti, notti troppo lunghe e finestre rimaste buie. Il giudice ascoltò anche il Sole, che non si difese: spiegò di non poter scegliere dove arrivare e che erano gli abitanti a dover costruire sentieri e accendere fuochi. La sentenza non assolse né condannò nessuno. Ordinò invece di costruire una lanterna in ogni luogo dimenticato, affinché la luce fosse anche una responsabilità condivisa."},
  dolce: {title:"La Pasticceria dei Ricordi",description:"Dolci speciali risvegliano ricordi, anche quelli più difficili.",text:"La pasticcera Otta preparava dolci capaci di evocare un ricordo preciso, ma non di modificarlo. Una caramella riportava alla mente il primo giorno di scuola, un biscotto il profumo di una casa lontana, una torta il suono di una persona amata. Un cliente le chiese di cancellare un ricordo doloroso. Otta rifiutò e gli preparò un dolce senza aroma, da condividere in silenzio. Anni dopo il cliente tornò per ringraziarla: il ricordo era rimasto, ma non era più l'unica cosa che riusciva a sentire."},
  marino: {title:"Il Diario del Guardiano dei Relitti",description:"Un guardiano del mare recupera messaggi perduti tra i relitti.",text:"Per quarant'anni il guardiano Eron esplorò relitti che il mare riportava a galla dopo le tempeste. Non cercava tesori: raccoglieva lettere, strumenti rotti e piccoli oggetti per restituirli alle famiglie. In una nave trovò centinaia di messaggi mai spediti, tutti indirizzati a persone diverse ma conclusi con la stessa frase: 'Avrei dovuto dirtelo prima'. Eron li trascrisse senza pubblicare i nomi. Il diario invita chi lo legge a non aspettare una tempesta per dire ciò che conta."},
  orso: {title:"La Gara dei Passi Silenziosi",description:"Una gara premia chi protegge gli animali, non chi corre più veloce.",text:"Ogni sette anni gli abitanti organizzavano una gara in cui vinceva chi riusciva ad attraversare la valle senza svegliare gli animali. Il campione più famoso, Torv, perse contro una bambina che si fermò a lungo accanto a un cucciolo ferito. Gli arbitri discussero se quella fosse una sconfitta o una vittoria: la bambina non aveva completato il percorso, ma nessun animale si era spaventato e il cucciolo era stato salvato. Da allora il premio viene assegnato a chi dimostra la maggiore attenzione, non a chi arriva per primo."},
  mago: {title:"Le Lettere Mai Consegnate",description:"Lettere senza destinatario danno vita a uno scambio misterioso.",text:"L'archivista Ilyon trovò una stanza piena di lettere indirizzate a persone inesistenti. Ogni busta conteneva una domanda che qualcuno aveva avuto paura di formulare: come si riconosce un amico, quando finisce un'infanzia, perché si cambia idea, cosa resta di una promessa. Ilyon rispose a ogni lettera, pur sapendo che nessuno avrebbe letto le risposte. Molto tempo dopo comparvero nuove buste con domande nate proprio dalle sue parole. L'archivista capì che la corrispondenza non cercava destinatari: era un modo per mantenere vivo il pensiero."},
  salato: {title:"Il Manuale delle Pietre che Cantano",description:"Pietre diverse si uniscono per creare una musica unica.",text:"La mineralogista Saren raccolse pietre provenienti da deserti, grotte e fondali. Scoprì che alcune producevano note diverse se riscaldate, immerse o sfiorate dal vento. Compose così uno strumento enorme, ma il risultato era sempre dissonante quando suonava da sola. Chiese allora a viaggiatori di portare pietre dai propri luoghi d'origine: messe insieme, crearono una melodia impossibile da ottenere con un solo minerale. Il manuale non contiene una partitura finale, soltanto istruzioni per aggiungere nuove voci senza cancellare quelle già presenti."}
};

HOUSE_BOOK_LORE.lumequieto = {title:"Le Lanterne che Ricordano",description:"Un custode racconta come nacque il primo sentiero illuminato.",text:"Quando Lumequieto era ancora un piccolo gruppo di case, una lanterna veniva accesa ogni sera davanti alla porta di chi era rimasto solo. Col tempo, gli abitanti iniziarono a lasciare messaggi accanto alle luci: promesse, indicazioni e ricordi da condividere. Il custode comprese che le lanterne non servivano a scacciare il buio, ma a rendere visibile la strada verso gli altri. Ogni fiamma conserva ancora una voce di chi è passato."};
HOUSE_BOOK_LORE.arabnite = {title:"Il Registro dei Cinque Barattoli",description:"Una storia sui mercanti che trasformarono i colpi precisi in monete condivise.",text:"Il primo bazar di Arabnite non aveva monete. I mercanti si scambiavano favori e dolci, finché cinque barattoli furono appesi all'ingresso per mettere alla prova la mira dei viaggiatori. Ogni bersaglio centrato valeva una moneta da spendere nel mercato comune. Gunvallo divenne famoso per la sua mira gentile: non sparava per rompere, ma per liberare le caramelle custodite nei vetri. Da allora i barattoli vengono riempiti di nuovo a ogni ciclo."};
HOUSE_BOOK_LORE.amargenta = {title:"Il Giardino del Retrogusto",description:"Gli appunti di chi coltivò il primo albero del caffè sopra il fiume.",text:"La prima pianta di caffè di Amargenta crebbe in una serra costruita accanto all'acqua. La custode annotava ogni cambiamento del terreno e ogni aroma che il vento portava dalle terrazze. Scoprì che il raccolto migliore nasceva quando il giardino veniva curato insieme: qualcuno raccoglieva, qualcuno tostava e qualcuno preparava una tazza per chi arrivava stanco. Il retrogusto, scrisse, è il ricordo di un gesto condiviso."};

const ROOM_VARIANTS = [
  {name:"Salotto", furniture:"sofa", accent:"rug"},
  {name:"Studio", furniture:"desk", accent:"map"},
  {name:"Camera", furniture:"bed", accent:"plant"},
  {name:"Bottega", furniture:"counter", accent:"wares"},
  {name:"Sala comune", furniture:"table", accent:"lamp"},
  {name:"Officina", furniture:"workbench", accent:"tools"}
];

function drawPlayerAvatar(ctx,x,y,frame=0){
  // Copia fedele del protagonista usato nell'overworld: stessi vestiti, zaino, capelli e sciarpa.
  const bob=frame?1:0;
  ctx.save();ctx.translate(Math.round(x/4)*4,Math.round(y/4)*4);
  ctx.fillStyle="rgba(0,0,0,.34)";ctx.beginPath();ctx.ellipse(1,19,19,6,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#49362d";ctx.fillRect(-14,-12,8,22);ctx.fillStyle="#9a623d";ctx.fillRect(-15,-10,7,14);ctx.fillStyle="#d49a55";ctx.fillRect(-14,-8,4,5);ctx.fillStyle="#55382c";ctx.fillRect(-8,-12,4,17);ctx.fillRect(5,-12,4,17);
  ctx.fillStyle="#26344e";ctx.fillRect(-9,5+(frame?1:0),8,12);ctx.fillRect(2,5+(frame?0:1),8,12);ctx.fillStyle="#40577e";ctx.fillRect(-8,7,5,7);ctx.fillRect(3,7,5,7);ctx.fillStyle="#30272a";ctx.fillRect(-11,15,10,5);ctx.fillRect(2,15,11,5);ctx.fillStyle="#b88955";ctx.fillRect(-10,15,7,2);ctx.fillRect(3,15,7,2);
  ctx.fillStyle="#8e452f";ctx.fillRect(-13,-14+bob,26,22);ctx.fillStyle="#d36b3f";ctx.fillRect(-10,-13+bob,20,18);ctx.fillStyle="#f0ad52";ctx.fillRect(-7,-12+bob,14,14);ctx.fillStyle="#8e452f";ctx.fillRect(-2,-12+bob,4,17);ctx.fillStyle="#f6d18a";ctx.fillRect(-1,-8+bob,2,3);ctx.fillRect(-1,-1+bob,2,3);
  ctx.fillStyle="#d99b70";ctx.fillRect(-17,-11+bob,5,14);ctx.fillRect(12,-11+bob,5,14);ctx.fillStyle="#c45c3d";ctx.fillRect(-17,-13+bob,5,5);ctx.fillRect(12,-13+bob,5,5);ctx.fillStyle="#302a32";ctx.fillRect(-17,1+bob,6,5);ctx.fillRect(11,1+bob,6,5);
  ctx.fillStyle="#b87956";ctx.fillRect(-5,-19+bob,10,7);ctx.fillStyle="#efc49a";ctx.fillRect(-10,-34+bob,20,17);ctx.fillStyle="#d99f78";ctx.fillRect(-10,-23+bob,4,5);ctx.fillRect(6,-23+bob,4,5);ctx.fillStyle="#33272a";ctx.fillRect(-11,-36+bob,22,7);ctx.fillRect(-9,-41+bob,18,6);ctx.fillRect(-12,-33+bob,5,7);ctx.fillRect(7,-34+bob,5,6);ctx.fillStyle="#f2bd55";ctx.fillRect(-12,-42+bob,24,5);ctx.fillRect(-7,-46+bob,14,4);ctx.fillStyle="#f7d58b";ctx.fillRect(-7,-41+bob,13,2);ctx.fillStyle="#29242a";ctx.fillRect(-6,-27+bob,3,3);ctx.fillRect(4,-27+bob,3,3);
  ctx.fillStyle="#7e2638";ctx.fillRect(-8,-17+bob,16,5);ctx.fillStyle="#d84e4d";ctx.fillRect(-7,-17+bob,14,3);ctx.fillRect(5,-14+bob,5,15);ctx.fillStyle="#f08a65";ctx.fillRect(6,-13+bob,2,8);
  ctx.fillStyle="rgba(255,226,163,.55)";ctx.fillRect(-8,-11+bob,3,2);ctx.fillRect(6,-9+bob,2,4);ctx.fillStyle="#e6bd79";ctx.fillRect(-9,4,3,2);ctx.fillRect(6,4,3,2);
  ctx.restore();
}

function drawBookcase(ctx,t){
  // Libreria leggibile e raggiungibile: libri distinti, piccolo bagliore sull'interazione.
  ctx.fillStyle="rgba(0,0,0,.24)";ctx.fillRect(55,258,126,105);
  ctx.fillStyle=t.dark;ctx.fillRect(48,248,126,105);
  ctx.fillStyle=t.trim;ctx.fillRect(54,254,114,93);
  for(let row=0;row<3;row++){
    const y=260+row*28;ctx.fillStyle=t.dark;ctx.fillRect(59,y+19,104,4);
    const colors=[t.accent,"#b85c4e","#d9bd79","#6f8eaa","#e6d9c2",t.light];
    for(let i=0;i<6;i++){const x=62+i*16;ctx.fillStyle=colors[(i+row*2)%colors.length];ctx.fillRect(x,y,10,18);ctx.fillStyle="rgba(255,255,255,.35)";ctx.fillRect(x+2,y+3,2,10);}
  }
  ctx.fillStyle=t.light;ctx.fillRect(83,238,54,7);ctx.fillStyle=t.trim;ctx.fillRect(94,229,32,9);
  ctx.fillStyle=t.dark;ctx.fillRect(109,224,3,8);
}

function drawFurniture(ctx,variant,t){
  const px=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  // Arredi posizionati ai lati: il corridoio centrale e l'uscita restano sempre liberi.
  const x=variant.furniture==="desk"||variant.furniture==="workbench"?555:548;
  const y=variant.furniture==="bed"?168:variant.furniture==="sofa"?180:270;
  px(x+5,y+8,175,64,"rgba(0,0,0,.22)");px(x,y,175,64,t.dark);px(x+5,y+5,165,14,t.accent);px(x+8,y+24,159,31,t.trim);
  if(variant.furniture==="bed"){px(x+10,y+8,54,43,t.light);px(x+72,y+8,90,43,t.accent);px(x+78,y+12,78,8,t.trim);}
  if(variant.furniture==="desk"||variant.furniture==="workbench"){px(x+18,y-22,138,23,t.dark);px(x+24,y-18,126,14,t.accent);px(x+30,y-15,22,7,t.light);px(x+90,y-15,42,7,t.trim);}
  if(variant.furniture==="sofa"){px(x+8,y-10,159,18,t.accent);px(x+12,y-6,36,12,t.trim);px(x+130,y-6,36,12,t.trim);}
  if(variant.furniture==="counter"){px(x-8,y-22,190,25,t.accent);px(x,y-17,174,8,t.light);}
  if(variant.furniture==="table"){px(x+18,y-14,140,15,t.accent);px(x+25,y+1,8,40,t.dark);px(x+142,y+1,8,40,t.dark);}
  if(variant.furniture==="workbench"){px(x+30,y-35,8,22,t.light);px(x+72,y-30,45,10,t.accent);px(x+136,y-34,7,20,t.light);}
}

function drawRoom(ctx,house,player,tick){
  const t=THEMES[house.city.faction]||THEMES.Umano;
  const variant=ROOM_VARIANTS[((house.number||1)-1)%ROOM_VARIANTS.length];
  ctx.clearRect(0,0,W,H);ctx.imageSmoothingEnabled=false;
  ctx.fillStyle="#111821";ctx.fillRect(0,0,W,H);
  // Stanza in prospettiva top-down, con profondità e finiture ispirate ai JRPG DS.
  ctx.fillStyle=t.wall;ctx.fillRect(20,16,760,488);
  ctx.fillStyle=t.dark;ctx.fillRect(35,112,730,370);
  ctx.fillStyle=t.floor;ctx.fillRect(43,120,714,354);
  for(let y=122;y<472;y+=44)for(let x=45+(Math.floor(y/44)%2)*22;x<755;x+=44){ctx.fillStyle="rgba(30,28,26,.13)";ctx.fillRect(x,y,42,2);ctx.fillRect(x,y,2,40);ctx.fillStyle="rgba(255,255,255,.08)";ctx.fillRect(x+5,y+5,13,2);}
  // Battiscopa, travi e pannelli murali.
  ctx.fillStyle=t.trim;ctx.fillRect(20,103,760,12);ctx.fillStyle=t.dark;ctx.fillRect(20,115,760,5);
  ctx.fillStyle=t.accent;ctx.fillRect(28,24,744,6);ctx.fillRect(28,24,6,79);ctx.fillRect(766,24,6,79);
  // Finestre laterali e luce naturale.
  ctx.fillStyle=t.dark;ctx.fillRect(78,42,118,54);ctx.fillRect(604,42,118,54);
  ctx.fillStyle=t.light;ctx.fillRect(84,48,106,42);ctx.fillRect(610,48,106,42);
  ctx.fillStyle=t.accent;ctx.fillRect(135,48,5,42);ctx.fillRect(84,67,106,4);ctx.fillRect(661,48,5,42);ctx.fillRect(610,67,106,4);
  // Emblema della fazione sulla parete di fondo.
  ctx.fillStyle=t.dark;ctx.fillRect(350,31,100,67);ctx.fillStyle=t.accent;ctx.fillRect(358,39,84,51);ctx.fillStyle=t.light;ctx.fillRect(378,51,44,27);
  ctx.fillStyle=t.trim;ctx.font="bold 11px monospace";ctx.textAlign="center";ctx.fillText(house.city.faction.toUpperCase(),400,87);
  // Tappeto centrale decorativo, fuori dal percorso verso la porta.
  ctx.fillStyle=t.dark;ctx.fillRect(270,205,260,116);ctx.fillStyle=t.accent;ctx.fillRect(278,213,244,100);ctx.fillStyle=t.trim;ctx.fillRect(290,225,220,76);
  ctx.fillStyle=t.light;ctx.fillRect(394,242,12,42);ctx.fillRect(375,257,50,10);
  // Arredi diversi per ogni casa.
  drawFurniture(ctx,variant,t);
  // Libreria fissa a sinistra: davanti rimane un'area di accesso libera.
  drawBookcase(ctx,t);
  // Pianta/lampada/oggetto distintivo per differenziare le sei case.
  ctx.fillStyle=t.dark;ctx.fillRect(690,375,42,42);ctx.fillStyle=t.accent;ctx.fillRect(696,366,30,14);ctx.fillStyle=t.light;ctx.fillRect(704,354,14,14);
  // Porta sud: nessun mobile, tappeto o collisione nel corridoio d'accesso.
  ctx.fillStyle=t.dark;ctx.fillRect(350,423,100,81);ctx.fillStyle=t.trim;ctx.fillRect(359,429,82,75);ctx.fillStyle="#111821";ctx.fillRect(368,436,64,68);
  ctx.fillStyle=t.accent;ctx.fillRect(421,469,5,5);
  // Abitante: identico renderer e scala degli NPC esterni (non ridotto a un overlay).
  drawAdventureTraveler(ctx,house.resident,house.city.faction,400,205,Math.floor(tick/18)%2,1,"down");
  ctx.fillStyle="rgba(7,13,18,.88)";ctx.fillRect(334,119,132,24);ctx.fillStyle=t.light;ctx.font="bold 12px monospace";ctx.textAlign="center";ctx.fillText(house.resident,400,135);
  // Protagonista con identica sprite, outfit e accessori dell'overworld.
  drawPlayerAvatar(ctx,player.x,player.y,Math.floor(tick/9)%2);
}

export default function AdventureHouseInterior({house,onExit}){
  const canvasRef=useRef(null),position=useRef({x:400,y:365}),keys=useRef({});
  const [dialogue,setDialogue]=useState(null),[nearNpc,setNearNpc]=useState(false),[nearExit,setNearExit]=useState(false),[nearBooks,setNearBooks]=useState(false);
  const [tick,setTick]=useState(0);
  const variant=ROOM_VARIANTS[((house.number||1)-1)%ROOM_VARIANTS.length];
  const title=house.city.id==="natura"?["Rifugio tra le fronde","Bottega dell'erborista","Casa del raccoglitore","Locanda del sottobosco","Dimora del custode","Officina del legno vivo"][(house.number||1)-1]:variant.name+" · "+house.city.faction;
  const theme=THEMES[house.city.faction]||THEMES.Umano;
  const bookLore=HOUSE_BOOK_LORE[house.city.id]||{};
  const bookTitle=bookLore.title||("Cronache segrete di "+house.city.city);
  const bookDescription=bookLore.description||("Un volume di racconti e annotazioni custodito a "+house.city.city+".");
  const bookText=bookLore.text||("Queste pagine custodiscono appunti e testimonianze storiche di "+house.city.city+".");
  useEffect(()=>{
    const down=e=>{const k=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d","e"].includes(k)){e.preventDefault();keys.current[k]=true;}};
    const up=e=>{keys.current[e.key.toLowerCase()]=false;};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);
    return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);};
  },[]);
  useEffect(()=>{
    let raf,last=0,frame=0;const ctx=canvasRef.current?.getContext("2d");if(!ctx)return;
    const loop=now=>{
      const dt=Math.min((now-last)/16.67,2);last=now;frame++;
      const k=keys.current;let dx=0,dy=0;
      if(k.w||k.arrowup)dy--;if(k.s||k.arrowdown)dy++;if(k.a||k.arrowleft)dx--;if(k.d||k.arrowright)dx++;
      if(dx||dy){
        const len=Math.hypot(dx,dy),next={x:Math.max(55,Math.min(745,position.current.x+dx/len*3.1*dt)),y:Math.max(185,Math.min(480,position.current.y+dy/len*3.1*dt))};
        // Collisioni solo sugli arredi laterali e sulla libreria; corridoio della porta sempre libero.
        const hitsBookcase=next.x>35&&next.x<190&&next.y>238&&next.y<366;
        const furnitureX=next.x>535&&next.x<745&&next.y>155&&next.y<365;
        const hitsRug=next.x>260&&next.x<540&&next.y>200&&next.y<320;
        const inDoorLane=Math.abs(next.x-400)<62&&next.y>405;
        if((!hitsBookcase&&!furnitureX&&!hitsRug)||inDoorLane)position.current=next;
      }
      const npc=Math.hypot(position.current.x-400,position.current.y-205)<92;
      const books=Math.hypot(position.current.x-190,position.current.y-300)<76;
      const exit=position.current.y>445&&Math.abs(position.current.x-400)<68;
      setNearNpc(npc);setNearBooks(books);setNearExit(exit);
      if(frame%8===0)setTick(t=>t+1);
      drawRoom(ctx,house,position.current,frame);raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf);
  },[house]);
  const interact=()=>{
    if(nearExit){onExit();return;}
    if(nearBooks){setDialogue({title:bookTitle,description:bookDescription,text:bookText,kind:"book"});return;}
    if(nearNpc)setDialogue({title:house.resident,text:house.dialogue||"Benvenuto! Questa casa custodisce una storia della città.",kind:"npc"});
  };
  const move=(key,active)=>{keys.current[key]=active;};
  return <div className="adventure-house-screen fixed inset-0 z-[90] flex flex-col text-white" style={{background:theme.dark}}><style>{`\n .adventure-house-screen .house-header { flex:0 0 auto; }\n .adventure-house-screen .house-stage { min-height:0; }\n .adventure-house-screen .house-footer { flex:0 0 auto; }\n @media(max-width:640px){ .adventure-house-screen .house-header { padding:9px 10px !important; gap:8px; align-items:flex-start; } .adventure-house-screen .house-title { font-size:14px !important; line-height:1.2; } .adventure-house-screen .house-stage { padding:5px !important; } .adventure-house-screen .house-canvas { border-width:2px !important; border-radius:8px !important; } .adventure-house-screen .house-footer { padding:8px 10px !important; gap:8px; } .adventure-house-screen .house-help { width:100%; font-size:10px !important; line-height:1.35; } .adventure-house-screen .house-controls { width:100%; justify-content:space-between; gap:5px !important; } .adventure-house-screen .house-controls button { min-width:38px; min-height:42px; padding:8px 10px !important; } .adventure-house-screen .house-controls button:last-child { flex:1; max-width:52%; font-size:10px; } .adventure-house-screen .house-dialog { bottom:8px !important; max-height:72% !important; width:94% !important; padding:12px !important; font-size:13px; } .adventure-house-screen .house-dialog p { line-height:1.45 !important; } }\n `}</style>
    <header className="house-header flex items-center justify-between border-b border-white/15 bg-black/55 px-4 py-3">
      <div><div className="text-[10px] font-black uppercase tracking-[.3em]" style={{color:theme.trim}}>{house.city.city} · {house.city.faction}</div><div className="house-title text-lg font-black">{title}</div></div>
      <div className="rounded-lg border px-3 py-2 text-[10px] font-black uppercase tracking-widest" style={{borderColor:theme.trim,color:theme.trim}}>Casa {house.number}/6</div>
    </header>
    <main className="house-stage relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2">
      <div className="relative w-full max-w-[1100px]">
        <canvas ref={canvasRef} width={W} height={H} className="house-canvas block aspect-[20/13] w-full rounded-xl border-4 shadow-2xl" style={{imageRendering:"pixelated",borderColor:theme.trim}}/>
        {dialogue&&<div className="house-dialog absolute bottom-3 left-1/2 max-h-[min(78%,560px)] w-[min(90%,620px)] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-xl border bg-black/95 p-4 text-sm shadow-xl" style={{borderColor:theme.trim}}>
          <div className="flex items-center gap-2"><span className="text-lg">{dialogue.kind==="book"?"📖":"✦"}</span><b style={{color:theme.trim}}>{dialogue.title}</b></div>
          {dialogue.description&&<p className="mt-2 text-xs italic leading-5 text-white/55">{dialogue.description}</p>}
          <p className="mt-2 max-h-[28vh] overflow-y-auto whitespace-pre-wrap break-words pr-1 leading-6 text-white/85">{dialogue.text}</p>
          <button onClick={()=>setDialogue(null)} className="mt-3 rounded-lg bg-white px-3 py-1.5 text-xs font-black text-black">Chiudi libro</button>
        </div>}
      </div>
    </main>
    <footer className="house-footer flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-black/55 px-4 py-3">
      <div className="house-help text-xs text-white/70">WASD / frecce · avvicinati alla libreria per leggere la lore · porta sud libera</div>
      <div className="flex items-center gap-2">
        <button onPointerDown={()=>move("arrowleft",true)} onPointerUp={()=>move("arrowleft",false)} onPointerLeave={()=>move("arrowleft",false)} className="rounded-lg bg-white/15 px-4 py-3 font-black">←</button>
        <div className="flex flex-col gap-1"><button onPointerDown={()=>move("arrowup",true)} onPointerUp={()=>move("arrowup",false)} onPointerLeave={()=>move("arrowup",false)} className="rounded-lg bg-white/15 px-4 py-1 font-black">↑</button><button onPointerDown={()=>move("arrowdown",true)} onPointerUp={()=>move("arrowdown",false)} onPointerLeave={()=>move("arrowdown",false)} className="rounded-lg bg-white/15 px-4 py-1 font-black">↓</button></div>
        <button onPointerDown={()=>move("arrowright",true)} onPointerUp={()=>move("arrowright",false)} onPointerLeave={()=>move("arrowright",false)} className="rounded-lg bg-white/15 px-4 py-3 font-black">→</button>
        <button onClick={interact} className="ml-2 rounded-xl px-5 py-3 text-xs font-black text-black" style={{background:theme.trim}}>{nearExit?"ESCI":nearBooks?"LEGGI LIBRO":nearNpc?"PARLA":"INTERAGISCI"}</button>
      </div>
    </footer>
  </div>;
}
