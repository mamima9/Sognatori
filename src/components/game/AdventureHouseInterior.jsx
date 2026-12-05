import React,{useEffect,useRef,useState} from "react";
import * as THREE from "three";
import { createSognatoreRiggedModel } from "@/lib/adventureSognatoreRig";
import { getAdventureRenderProfile } from "@/lib/adventureRenderProfile";
import { getCameraRelativeAdventureVector } from "@/lib/adventureJoystick";

const THEMES={
 Natura:{wall:"#496b4d",floor:"#a6a17a",trim:"#d7d09b",accent:"#78a85b",light:"#d8e6b0"},
 Robot:{wall:"#334c60",floor:"#778f98",trim:"#c5e5df",accent:"#55b8bd",light:"#d8f4ec"},
 Demone:{wall:"#512f3b",floor:"#8b6255",trim:"#f0c18b",accent:"#c85a54",light:"#f5d6a5"},
 Nuvola:{wall:"#607b96",floor:"#b8cbd8",trim:"#f2eee5",accent:"#9fc5e5",light:"#f7f4ef"},
 Umano:{wall:"#674a3a",floor:"#b99a72",trim:"#f0d9aa",accent:"#bd8053",light:"#f4e4c4"},
 Luce:{wall:"#786333",floor:"#d1bd86",trim:"#fff2c5",accent:"#e5c45d",light:"#fff8db"},
 Dolce:{wall:"#75536e",floor:"#c99daf",trim:"#ffe7ec",accent:"#d98fbd",light:"#fff0f4"},
 Marino:{wall:"#28576a",floor:"#76aaa9",trim:"#d4f2e9",accent:"#49a6b5",light:"#e2f8ef"},
 Orso:{wall:"#514032",floor:"#aa8b64",trim:"#ecd6a6",accent:"#b88b55",light:"#f0dfbb"},
 Mago:{wall:"#423858",floor:"#9588b1",trim:"#e8ddf7",accent:"#a48bd8",light:"#f2eaff"},
 Salato:{wall:"#666d69",floor:"#c3c2b5",trim:"#f4ecd5",accent:"#aab6ae",light:"#f7f3e7"},
 Lumequieto:{wall:"#263d32",floor:"#b6a77b",trim:"#f2d89d",accent:"#e6b95d",light:"#f6e8bd"},
 Arabnite:{wall:"#5a3d55",floor:"#b78d61",trim:"#f4d18c",accent:"#e68e5c",light:"#fff0c8"},
 Amargenta:{wall:"#3b4d3e",floor:"#ad8968",trim:"#f1d4a0",accent:"#77b78b",light:"#f5e5c3"}
};
const LORE={
 demone:["Il Processo delle Sette Ombre","Sette testimonianze custodiscono le molte versioni di una persona."],
 robot:["Il Gioco che Nessuno Riuscì a Vincere","Un automa scopre che una regola può lasciare spazio alla sorpresa."],
 natura:["Il Bestiario delle Creature Invisibili","Tracce e suoni rivelano creature che nessuno riesce a vedere."],
 nuvola:["Il Cartografo che Mappava i Sogni","Mappe sospese collegano sogni di persone lontane."],
 umano:["La Locanda delle Cose Perdute","Una locanda custodisce ciò che le persone smarriscono dentro di sé."],
 luce:["Il Processo al Sole","La luce diventa una responsabilità condivisa."],
 dolce:["La Pasticceria dei Ricordi","Dolci speciali risvegliano ricordi lontani."],
 marino:["Il Faro delle Maree","Un faro custodisce le rotte di chi torna a casa."],
 orso:["La Gara della Gentilezza","La vittoria appartiene a chi protegge i più fragili."],
 mago:["Le Lettere Mai Consegnate","Lettere senza destinatario alimentano uno scambio misterioso."],
 salato:["Il Manuale delle Pietre che Cantano","Pietre diverse si uniscono per creare una melodia."],
 lumequieto:["Le Lanterne che Ricordano","Ogni lanterna custodisce la voce di chi ha attraversato la piazza."],
 arabnite:["Il Registro dei Cinque Barattoli","I mercanti trasformarono la mira gentile in una ricompensa condivisa."],
 amargenta:["Il Giardino del Retrogusto","Il primo giardino insegna che il raccolto migliore nasce dalla cura condivisa."]
};
const HOUSE_BOOKS=[
 ["Il quaderno delle piccole promesse","Tra queste pagine sono annotate le promesse mantenute dagli abitanti."],
 ["La mappa dei sentieri dimenticati","Questa mappa racconta una scorciatoia che appare soltanto a chi osserva con pazienza."],
 ["Ricette per giornate impossibili","Ogni ricetta nasce da un ricordo e cambia leggermente con chi la prepara."],
 ["Il diario delle cose invisibili","L'autore descrive dettagli che quasi tutti attraversano senza notarli."],
 ["Cronache di una notte speciale","Una notte, qualcuno lasciò qui un messaggio che cambiò il quartiere."],
 ["Atlante dei sogni condivisi","Le annotazioni mostrano come un sogno possa diventare un luogo per tutti."]
];
const HOUSE_RESIDENT_ASIDES=[
 "Da allora custodisco questa storia come un piccolo segreto di famiglia.",
 "Se tornerai, forse potrò raccontarti ciò che manca tra queste righe.",
 "Ho imparato che anche un gesto minuscolo può cambiare il destino di una città.",
 "Questa casa è il posto in cui raccolgo le tracce dei viaggiatori.",
 "Non tutto ciò che conta si trova sulle mappe: alcune cose si scoprono parlando.",
 "Ogni oggetto qui dentro mi ricorda una persona che ha attraversato la città."
];
function mat(color,roughness=.82,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function box(scene,x,y,z,w,h,d,material,cast=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m;}
function addResident(scene,theme,x,z){
 const g=new THREE.Group(),body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.7,5,10),mat(theme.accent));body.position.y=.9;g.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.27,18,14),mat("#e6bd98"));head.position.y=1.65;g.add(head);
 const hat=new THREE.Mesh(new THREE.ConeGeometry(.35,.48,8),mat(theme.trim));hat.position.y=2.02;g.add(hat);
 const eyes=mat("#29242a");for(const ex of [-.09,.09]){const e=new THREE.Mesh(new THREE.SphereGeometry(.025,8,8),eyes);e.position.set(ex,1.68,.245);g.add(e);}
 g.position.set(x,0,z);scene.add(g);return g;
}
export default function AdventureHouseInterior({house,avatarCharacter=null,onExit}){
 const host=useRef(null),[near,setNear]=useState(""),[dialogue,setDialogue]=useState(null),[tick,setTick]=useState(0);
 const pos=useRef(new THREE.Vector3(0,0,3)),keys=useRef({}),onExitRef=useRef(onExit),touchMove=useRef({x:0,y:0}),lookPointer=useRef(null),cameraOrbit=useRef({yaw:0,pitch:.42,distance:10});
 const faction=house?.city?.faction||"Umano",theme=THEMES[faction]||THEMES.Umano;
 const cityId=house?.city?.id||"umano",lore=LORE[cityId]||["Cronache della città","Un volume raccoglie storie e testimonianze di questo luogo."];
 const houseNumber=Math.max(1,Number(house?.number)||1);
 const buildingType=house?.buildingType||"home";
 const isMarket=buildingType==="market",isArchive=buildingType==="archive";
 const variant=isMarket?3:isArchive?5:(houseNumber-1)%6;
 const roomName=isMarket?"Bottega":isArchive?"Archivio":["Salotto","Studio","Camera","Bottega","Sala comune","Officina"][variant];
 const residentName=house?.resident||"Abitante";
 const book=isMarket
  ? ["Registro delle merci e dei mercanti","Il registro annota prodotti, provenienze e scambi della bottega. Ogni merce racconta il bioma e il lavoro degli abitanti."]
  : isArchive
   ? ["Atlante delle cronache cittadine","L'atlante raccoglie mappe, cronache e testimonianze dei viandanti. Le pagine mostrano come i quartieri siano cambiati nel tempo."]
   : HOUSE_BOOKS[(houseNumber-1)%HOUSE_BOOKS.length];
 const bookTitle=book[0]+" · "+(house?.city?.city||"Città")+" · "+residentName+" · Casa "+houseNumber;
 const bookDialogue=book[1]+" "+lore[1]+" In questo volume, "+residentName+" ha lasciato una nota legata alla casa numero "+houseNumber+" di "+(house?.city?.city||"questa città")+".";

 const residentDialogue=(house?.dialogue||residentName+" ti dà il benvenuto nella sua casa di "+(house?.city?.city||"questa città")+".")+" "+HOUSE_RESIDENT_ASIDES[(houseNumber-1)%HOUSE_RESIDENT_ASIDES.length];
 useEffect(()=>{onExitRef.current=onExit},[onExit]);
 useEffect(()=>{
  const root=host.current;if(!root)return;
  let alive=true,raf=0,last=0,lastFrame=0,frame=0;
  const scene=new THREE.Scene();scene.background=new THREE.Color(theme.wall);scene.fog=new THREE.Fog(theme.wall,18,38);
  const camera=new THREE.PerspectiveCamera(54,root.clientWidth/Math.max(1,root.clientHeight),.1,80);
  const renderProfile=getAdventureRenderProfile({width:window.innerWidth,devicePixelRatio:window.devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory});
  const renderer=new THREE.WebGLRenderer({antialias:renderProfile.antialias,alpha:false,powerPreference:"high-performance"});renderer.setPixelRatio(renderProfile.pixelRatio);renderer.setSize(Math.max(1,root.clientWidth),Math.max(1,root.clientHeight));renderer.shadowMap.enabled=!renderProfile.constrained;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;root.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight("#e8f4ff","#342c2b",1.65));
  const lamp=new THREE.PointLight(theme.light,48,20);lamp.position.set(0,4.2,0);lamp.castShadow=!renderProfile.constrained;lamp.shadow.mapSize.set(Math.min(renderProfile.shadowMapSize,1024),Math.min(renderProfile.shadowMapSize,1024));scene.add(lamp);
  const sun=new THREE.DirectionalLight("#fff0d6",2.1);sun.position.set(-4,8,6);sun.castShadow=!renderProfile.constrained;sun.shadow.mapSize.set(Math.min(renderProfile.shadowMapSize,1024),Math.min(renderProfile.shadowMapSize,1024));scene.add(sun);
  const floor=mat(theme.floor),wall=mat(theme.wall),trim=mat(theme.trim),accent=mat(theme.accent),dark=mat("#332a27"),wood=mat("#765039");
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(12,12),floor);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  // Three solid walls and a framed, open doorway: the room is a walkable 3D volume.
  box(scene,0,2.1,-5.7,12,4.2,.35,wall);box(scene,-5.8,2.1,0,.35,4.2,11.5,wall);box(scene,5.8,2.1,0,.35,4.2,11.5,wall);
  box(scene,0,4.25,0,12,.3,12,trim,false);
  for(let x=-5.4;x<=5.4;x+=2.7){box(scene,x,2.15,-5.48,.08,4,.1,trim,false);}
  // Windows, beams, faction crest and layered wall mouldings.
  for(const x of [-3.6,3.6]){box(scene,x,2.7,-5.48,1.65,1.45,.12,dark);box(scene,x,2.7,-5.38,1.42,1.2,.08,mat(theme.light));box(scene,x,2.7,-5.28,.08,1.2,.08,accent);box(scene,x,2.7,-5.27,1.42,.07,.08,accent);}
  box(scene,0,2.8,-5.35,1.7,1.25,.12,dark);box(scene,0,2.8,-5.25,1.42,.98,.08,accent);
  const crest=new THREE.Mesh(new THREE.OctahedronGeometry(.42),mat(theme.light,.35,.15));crest.position.set(0,2.8,-5.13);scene.add(crest);
  for(let z=-4;z<=4;z+=2)box(scene,-5.55,3.8,z,.12,.16,.12,trim,false);
  // Room-specific 3D furniture, with clear central circulation to the south exit.
  const table=box(scene,variant===1||variant===5?2.7:2.9,.78,-1.7,2.3,.22,1.35,wood);
  for(const x of [1.85,3.55])for(const z of [-2.15,-1.25])box(scene,x,.38,z,.14,.76,.14,dark);
  if(variant===0){box(scene,2.8,.72,-3.65,3,.65,.9,accent);box(scene,2.8,1.18,-4.05,3,.25,.25,trim);}
  if(variant===1||variant===5){box(scene,2.8,1.3,-3.6,2.4,.16,.8,accent);for(let i=0;i<5;i++)box(scene,1.9+i*.42,1.55,-3.6,.24,.34,.48,i%2?trim:accent);}
  if(variant===2){box(scene,2.8,.5,-3.7,3.1,.55,1.5,accent);box(scene,2.8,.88,-4.1,3,.25,.65,trim);}
  if(variant===3){box(scene,2.8,1,-3.6,3.2,1.2,.6,wood);for(let i=0;i<4;i++)box(scene,1.6+i*.8,1.65,-3.6,.48,.12,.55,accent);}
  if(variant===4){const bench=box(scene,2.8,.65,-3.6,3,.4,.75,accent);bench.rotation.z=.03;}
  if(isMarket){
   // A proper merchant counter, product jars and storage crates make the civic shop legible.
   box(scene,2.75,.72,-3.45,3.35,.9,.82,wood);box(scene,2.75,1.2,-3.45,3.48,.14,.94,trim);
   for(let i=0;i<4;i++){const jar=new THREE.Mesh(new THREE.CylinderGeometry(.19,.23,.55,12),mat(["#d78b55","#8eaa6a","#d7bd77","#8a78b5"][i]));jar.position.set(1.55+i*.78,1.55,-3.42);jar.castShadow=true;scene.add(jar);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.08,12),accent);cap.position.set(1.55+i*.78,1.87,-3.42);scene.add(cap);}
   for(let i=0;i<3;i++){box(scene,-3.7+i*.65,.38,2.75,.58,.68,.62,i%2?wood:accent);box(scene,-3.7+i*.65,.75,2.75,.62,.08,.66,trim);}
   box(scene,0,3.65,-5.35,3.2,.18,.12,accent);const shopCrest=new THREE.Mesh(new THREE.OctahedronGeometry(.42),mat(theme.light,.3,.2));shopCrest.position.set(0,3.25,-5.2);scene.add(shopCrest);
  }
  if(isArchive){
   // The archive gains a second bookcase, a map wall and a central reading desk.
   box(scene,4.75,1.35,-1.4,1.1,2.7,.65,wood);
   for(let row=0;row<3;row++){box(scene,4.72,.55+row*.78,-1.02,1.02,.08,.08,trim);for(let i=0;i<5;i++)box(scene,4.32+i*.2,.88+row*.78,-1.04,.13,.52,.18,[accent,trim,mat("#b85c4e"),mat("#6f8eaa")][(i+row+1)%4]);}
   for(let i=0;i<3;i++){box(scene,-1.5+i*1.5,2.65,-5.32,1.15,1.25,.12,dark);box(scene,-1.5+i*1.5,2.65,-5.22,.96,1.04,.08,i===1?accent:trim);}
   box(scene,0,.92,1.55,3.5,.18,2.1,wood);for(let i=0;i<4;i++)box(scene,-1.15+i*.75,1.12,1.55,.5,.08,1.45,i%2?trim:accent);
  }
  // Bookcase on the west wall, readable volumes and a reachable interaction spot.
  box(scene,-4.75,1.35,-1.4,1.1,2.7,.65,wood);for(let row=0;row<3;row++){box(scene,-4.72,.55+row*.78,-1.02,1.02,.08,.08,trim);for(let i=0;i<5;i++)box(scene,-5.12+i*.2,.88+row*.78,-1.04,.13,.52,.18,[accent,trim,mat("#b85c4e"),mat("#6f8eaa")][(i+row)%4]);}
  // Faction-specific signature props.
  if(cityId==="nuvola"){for(let i=0;i<3;i++){const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.48+i*.12),mat(theme.light,.28,.2));crystal.position.set(-2.8,1.4+i*.45,-3.8);scene.add(crystal);}}
  else if(cityId==="natura"){const trunk= new THREE.Mesh(new THREE.CylinderGeometry(.28,.42,2.6,9),wood);trunk.position.set(-3.8,1.3,2.8);scene.add(trunk);for(let i=0;i<4;i++){const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(.85,1),accent);leaf.position.set(-3.8+(i%2)*.5,2.6+Math.floor(i/2)*.55,2.8);scene.add(leaf);}}
  else if(cityId==="robot"){for(let i=0;i<3;i++){const gear=new THREE.Mesh(new THREE.TorusGeometry(.45+i*.15,.09,8,20),mat(theme.light,.35,.7));gear.position.set(-3.8,1.1+i*.8,2.5);scene.add(gear);}}
  else if(cityId==="demone"){const flame=new THREE.Mesh(new THREE.ConeGeometry(.45,1.4,7),new THREE.MeshStandardMaterial({color:"#f07843",emissive:"#b53c20",emissiveIntensity:.65}));flame.position.set(-3.8,1,2.5);scene.add(flame);}
  else if(cityId==="marino"){const pool=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,.2,32),new THREE.MeshStandardMaterial({color:"#49a6b5",transparent:true,opacity:.75,roughness:.2}));pool.position.set(-3.5,.12,2.8);scene.add(pool);}
  // Resident and player are genuine 3D meshes, not a canvas overlay.
  const resident=addResident(scene,theme,0,-1.2);
  const player=new THREE.Group();const playerModel=avatarCharacter?createSognatoreRiggedModel(THREE,avatarCharacter,{targetHeight:2.05}):null;if(playerModel){playerModel.name="house-protagonist-"+avatarCharacter.id;player.add(playerModel);}else{const body=new THREE.Mesh(new THREE.CapsuleGeometry(.3,.72,5,10),mat("#d36b3f"));body.position.y=.86;player.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.25,16,12),mat("#efc49a"));head.position.y=1.58;player.add(head);const hat=new THREE.Mesh(new THREE.ConeGeometry(.31,.48,9),mat("#33272a"));hat.position.y=1.98;player.add(hat);}player.position.copy(pos.current);scene.add(player);
  // Exit arch remains unobstructed.
  box(scene,-.9,1.2,5.35,.18,2.4,.22,trim);box(scene,.9,1.2,5.35,.18,2.4,.22,trim);box(scene,0,2.35,5.35,2,.2,.22,trim);
  const resize=()=>{if(!alive)return;const width=Math.max(1,root.clientWidth),height=Math.max(1,root.clientHeight);camera.aspect=width/height;camera.updateProjectionMatrix();const nextProfile=getAdventureRenderProfile({width:window.innerWidth,devicePixelRatio:window.devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory});renderer.setPixelRatio(nextProfile.pixelRatio);renderer.setSize(width,height,false);};
  const resizeObserver=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;resizeObserver?.observe(root);window.addEventListener("resize",resize);
  const onContextLost=event=>{event.preventDefault();alive=false;setDialogue({title:"Mondo 3D in pausa",text:"La scheda grafica ha interrotto il contesto 3D. Esci e rientra nella casa per riprendere."});};
  const onContextRestored=()=>window.location.reload();
  renderer.domElement.addEventListener("webglcontextlost",onContextLost,false);renderer.domElement.addEventListener("webglcontextrestored",onContextRestored,false);
  const onLookDown=e=>{if(e.clientX<root.getBoundingClientRect().left+root.clientWidth*.38)return;lookPointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture?.(e.pointerId);};
  const onLookMove=e=>{const drag=lookPointer.current;if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;cameraOrbit.current.yaw-=dx*.006;cameraOrbit.current.pitch=THREE.MathUtils.clamp(cameraOrbit.current.pitch+dy*.004,.18,1.05);};
  const onLookUp=e=>{if(lookPointer.current?.id===e.pointerId)lookPointer.current=null;};
  renderer.domElement.addEventListener("pointerdown",onLookDown);renderer.domElement.addEventListener("pointermove",onLookMove);renderer.domElement.addEventListener("pointerup",onLookUp);renderer.domElement.addEventListener("pointercancel",onLookUp);
  const animate=now=>{if(!alive)return;raf=requestAnimationFrame(animate);if(now-lastFrame<1000/renderProfile.maxFps)return;lastFrame=now;const dt=Math.min((now-last)/1000,.04)||.016;last=now;frame++;
   const k=keys.current,stick=touchMove.current,orbit=cameraOrbit.current;
   let forward=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0)-stick.y;
   let side=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0)+stick.x;
   const inputLength=Math.hypot(forward,side);if(inputLength>1){forward/=inputLength;side/=inputLength;}
   if(inputLength>.04){const cameraRelative=getCameraRelativeAdventureVector(side,-forward,orbit.yaw),dx=cameraRelative.x,dz=cameraRelative.z;const nx=THREE.MathUtils.clamp(player.position.x+dx*3.4*dt,-4.8,4.8),nz=THREE.MathUtils.clamp(player.position.z+dz*3.4*dt,-4.5,4.85);const blocked=(nx<-4&&nz<-2.2&&nz<-.7)||(nx>1.3&&nz<-2.5&&nz<-.7);if(!blocked){player.position.x=nx;player.position.z=nz;}player.rotation.y=Math.atan2(dx,dz);}
   const npcNear=Math.hypot(player.position.x,player.position.z+1.2)<1.65,bookNear=Math.hypot(player.position.x+4.1,player.position.z+1.4)<1.65,exitNear=player.position.z>4.05&&Math.abs(player.position.x)<1.2;
   const next=exitNear?"exit":bookNear?"book":npcNear?"npc":"";if(next!==nearRef.current){nearRef.current=next;setNear(next);}
   playerModel?.userData?.updateAnimation?.(now/1000,inputLength>.04);resident.rotation.y=Math.sin(now*.001)*.12;
   const horizontal=orbit.distance*Math.cos(orbit.pitch),vertical=orbit.distance*Math.sin(orbit.pitch);
   camera.position.lerp(new THREE.Vector3(player.position.x+Math.sin(orbit.yaw)*horizontal,player.position.y+1+vertical,player.position.z+Math.cos(orbit.yaw)*horizontal),.16);
   camera.lookAt(player.position.x,1,player.position.z);renderer.render(scene,camera);
  };const nearRef={current:""};raf=requestAnimationFrame(animate);
  const interaction=()=>{const p=player.position;const exitNear=p.z>4.05&&Math.abs(p.x)<1.2,bookNear=Math.hypot(p.x+4.1,p.z+1.4)<1.65,npcNear=Math.hypot(p.x,p.z+1.2)<1.65;if(exitNear){onExitRef.current?.();return;}if(bookNear)setDialogue({title:bookTitle,text:bookDialogue});else if(npcNear)setDialogue({title:residentName+" · Casa "+houseNumber,text:residentDialogue});};
  root.__interact=interaction;
  return()=>{alive=false;cancelAnimationFrame(raf);resizeObserver?.disconnect();window.removeEventListener("resize",resize);renderer.domElement.removeEventListener("webglcontextlost",onContextLost,false);renderer.domElement.removeEventListener("webglcontextrestored",onContextRestored,false);renderer.domElement.removeEventListener("pointerdown",onLookDown);renderer.domElement.removeEventListener("pointermove",onLookMove);renderer.domElement.removeEventListener("pointerup",onLookUp);renderer.domElement.removeEventListener("pointercancel",onLookUp);delete root.__interact;scene.traverse(o=>{o.geometry?.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.filter(Boolean).forEach(m=>m.dispose());});renderer.dispose();if(renderer.domElement.parentNode===root)root.removeChild(renderer.domElement);};
 },[house,theme,cityId,lore,avatarCharacter?.id]);
 useEffect(()=>{const down=e=>{const k=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k)){e.preventDefault();keys.current[k]=true;}if(k==="e")host.current?.__interact?.();};const up=e=>{keys.current[e.key.toLowerCase()]=false;};window.addEventListener("keydown",down);window.addEventListener("keyup",up);return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);};},[]);
 return <div className="adventure-house-screen fixed inset-0 z-[90] flex flex-col text-white" style={{background:theme.wall}}>
  <header className="flex items-center justify-between border-b border-white/15 bg-black/45 px-4 py-3"><div><div className="text-[10px] font-black uppercase tracking-[.3em]" style={{color:theme.trim}}>{house?.city?.city} · {faction}</div><div className="text-lg font-black">{roomName} · {faction}</div></div><div className="rounded-lg border px-3 py-2 text-[10px] font-black uppercase tracking-widest" style={{borderColor:theme.trim,color:theme.trim}}>{isMarket?"BOTTEGA":isArchive?"ARCHIVIO":"CASA "+(house?.number||1)+"/6"}</div></header>
  <main className="relative min-h-0 flex-1"><div ref={host} className="h-full w-full touch-none"/><div className="pointer-events-none absolute right-5 top-5 rounded-full border border-white/25 bg-black/30 px-3 py-2 text-[10px] font-bold tracking-wide text-white/70">TRASCINA PER RUOTARE LA TELECAMERA</div><div className="absolute bottom-5 left-5 z-10 grid h-[126px] w-[126px] touch-none place-items-center rounded-full border-2 border-white/35 bg-black/35 shadow-xl" style={{touchAction:"none"}} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();const x=(e.clientX-r.left-r.width/2)/(r.width*.34),y=(e.clientY-r.top-r.height/2)/(r.height*.34);const len=Math.hypot(x,y),scale=len>1?1/len:1;touchMove.current={x:x*scale,y:y*scale};}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect();const x=(e.clientX-r.left-r.width/2)/(r.width*.34),y=(e.clientY-r.top-r.height/2)/(r.height*.34);const len=Math.hypot(x,y),scale=len>1?1/len:1;touchMove.current={x:x*scale,y:y*scale};}} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);touchMove.current={x:0,y:0};}} onPointerCancel={()=>{touchMove.current={x:0,y:0};}} onLostPointerCapture={()=>{touchMove.current={x:0,y:0};}}><div className="pointer-events-none h-10 w-10 rounded-full border border-white/60 bg-white/25 shadow-lg"/></div>{near&&<button onClick={()=>host.current?.__interact?.()} className="absolute bottom-8 right-5 z-10 rounded-xl px-5 py-4 text-xs font-black text-black shadow-xl" style={{background:theme.trim}}>{near==="exit"?"ESCI":near==="book"?"LEGGI":near==="npc"?"PARLA":"INTERAGISCI"}</button>}{dialogue&&<div className="absolute bottom-4 left-1/2 z-20 max-h-[42%] w-[min(90%,620px)] -translate-x-1/2 overflow-y-auto rounded-xl border bg-black/90 p-4 text-sm shadow-xl" style={{borderColor:theme.trim}}><b style={{color:theme.trim}}>{dialogue.title}</b><p className="mt-2 leading-6 text-white/85">{dialogue.text}</p><button onClick={()=>setDialogue(null)} className="mt-3 rounded-lg bg-white px-3 py-2 text-xs font-black text-black">Chiudi</button></div>}</main>
  <footer className="border-t border-white/10 bg-black/50 px-3 py-2 text-center text-xs text-white/70">Joystick per muoverti · trascina a destra per ruotare la visuale · E per interagire</footer>
 </div>;
}
