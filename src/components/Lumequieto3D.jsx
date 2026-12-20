import React,{useEffect,useRef,useState} from "react";
import * as THREE from "three";
import { loadAdventureGLBModel, isAdventureGLBCharacter } from "@/lib/adventureGLBModels";
import { ADVENTURE_CITIES, ADVENTURE_FACTION_LORE, ADVENTURE_WILD_AREAS } from "@/lib/adventureCampaignData";
import { ADVENTURE_CITY_SPECIALS } from "@/lib/adventureCitySpecials";
import { getAdventureCityDungeonBoss } from "@/lib/adventureCityDungeonBosses";
import { getAdventureWorldAbility } from "@/lib/adventureWorldAbilities";
import { FACTION_COLORS } from "@/lib/typeChart";
import { ADVENTURE_WORLD_CITY_BOUNDS, ADVENTURE_WORLD_CITY_OPTIONS, createAdventureWorldCityCatalog, getAdventureWorldCity } from "@/lib/adventureWorldCities";
import { getResidentQuestResourceNodes } from "@/lib/cityxiv/residentQuests";
import { getLegacySognatoreHabitat } from "@/lib/legacySognatoreHabitats";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "@/lib/adventureJoystick";
import { createSognatoreRiggedModel } from "@/lib/adventureSognatoreRig";
import { ROSTER } from "@/lib/sognatoriData";
import { clampAdventureCameraPitch, getAdventureCameraOffset } from "@/lib/adventureCamera";
import { getAdventureCameraDragDelta, isAdventureCameraDrag } from "@/lib/adventureCameraGesture";
import { getAdventureRenderProfile } from "@/lib/adventureRenderProfile";
import { getAdventureSognatoreDialogue } from "@/lib/adventureSognatoreDialogues";
import { resolveAdventureWorldMovement } from "@/lib/adventureWorldCollision";
import { ADVENTURE_CITY_BENCH_SPOTS, ADVENTURE_CITY_PLANTER_SPOTS, findSafeAdventureSognatoreSpawn, getAdventureCityHouseLayout, getAdventureHouseCollisionFootprints, getAdventureHouseDoorApproach } from "@/lib/adventureHousePlacement";

const WORLD_CITIES = createAdventureWorldCityCatalog(ADVENTURE_CITIES, ADVENTURE_FACTION_LORE);

export default function Lumequieto3D({cityId="lumequieto",stage=0,restorePosition={x:0,z:3},restoreKey=0,avatarCharacter=null,controlsHidden=false,realtimeSync=false,worldAbilityCharacterId=null,onWorldAbilityFeedback=()=>{},onPositionChange=()=>{},onLocationChange=()=>{},onAdventureEvent=()=>{},remotePlayers=[],collectedResourceNodeIds=[],torsoGraffitiDistrictsFound=[]}){
function disposeAdventureModel(root){root?.traverse(node=>{node.geometry?.dispose();const materials=Array.isArray(node.material)?node.material:[node.material];materials.filter(Boolean).forEach(material=>{material.map?.dispose();material.dispose?.()})})}

const MAPS=[
 {name:"Piazza delle Lanterne",areaA:"Piazza",areaB:"Sentiero delle Lanterne",sky:"#91bde0",fog:"#91bde0",ground:"#5d914d",path:"#c7a779"},
 {name:"Bosco dei Sussurri",areaA:"Bosco",areaB:"Radura dei Sussurri",sky:"#86b5a0",fog:"#86b5a0",ground:"#345e3b",path:"#b79a70"},
 {name:"Archivio Sommerso",areaA:"Archivio",areaB:"Sala delle Rune",sky:"#607d9f",fog:"#607d9f",ground:"#455c70",path:"#c0b9a5"},
 {name:"Sala del Sigillo",areaA:"Sala del Sigillo",areaB:"Cerchio Vivente",sky:"#514578",fog:"#514578",ground:"#302746",path:"#9382b6"}
];

 const mount=useRef(null),eventRef=useRef(onAdventureEvent),locationRef=useRef(onLocationChange),positionCallbackRef=useRef(onPositionChange),restorePositionRef=useRef(restorePosition),stageRef=useRef(stage),remotePlayersRef=useRef(remotePlayers),controlsHiddenRef=useRef(controlsHidden),abilityCharacterRef=useRef(worldAbilityCharacterId),abilityFeedbackRef=useRef(onWorldAbilityFeedback);
 const characterPlaneRef=useRef(null),characterRigRef=useRef(null),characterModelRef=useRef(null),characterTextureRef=useRef(null),resourceNodeGroupsRef=useRef(new Map()),collectedResourceNodeIdsRef=useRef(new Set(collectedResourceNodeIds)),torsoGraffitiGroupsRef=useRef(new Map()),torsoGraffitiDistrictsFoundRef=useRef(torsoGraffitiDistrictsFound);
 const [hint,setHint]=useState("Esplora la mappa"),[dialog,setDialog]=useState(""),[dialogTitle,setDialogTitle]=useState(""),[mobile,setMobile]=useState(false),[joystick,setJoystick]=useState({x:0,y:0}),[nearbyInteractable,setNearbyInteractable]=useState(null),[worldError,setWorldError]=useState("");
 const nearbyInteractableRef=useRef(null);
 useEffect(()=>{eventRef.current=onAdventureEvent;locationRef.current=onLocationChange;positionCallbackRef.current=onPositionChange;restorePositionRef.current=restorePosition;stageRef.current=stage;remotePlayersRef.current=remotePlayers;controlsHiddenRef.current=controlsHidden;abilityCharacterRef.current=worldAbilityCharacterId;abilityFeedbackRef.current=onWorldAbilityFeedback},[onAdventureEvent,onLocationChange,onPositionChange,restorePosition,stage,remotePlayers,controlsHidden,worldAbilityCharacterId,onWorldAbilityFeedback]);
 useEffect(()=>{
  const collected=new Set(Array.isArray(collectedResourceNodeIds)?collectedResourceNodeIds:[]);
  collectedResourceNodeIdsRef.current=collected;
  resourceNodeGroupsRef.current.forEach((entry,id)=>{const visible=!collected.has(id);entry.group.visible=visible;entry.marker.visible=visible;});
 },[collectedResourceNodeIds]);
 useEffect(()=>{
  torsoGraffitiDistrictsFoundRef.current=Array.isArray(torsoGraffitiDistrictsFound)?torsoGraffitiDistrictsFound:[];
  torsoGraffitiGroupsRef.current.forEach((entry,districtId)=>{
   const found=torsoGraffitiDistrictsFoundRef.current.includes(districtId);
   entry.material.opacity=found?.42:1;
   entry.interactionGroup.visible=!found;
  });
 },[torsoGraffitiDistrictsFound]);
 useEffect(()=>{
  const host=mount.current;if(!host)return;
  setWorldError("");
  try {
  const city = stage === 0 ? getAdventureWorldCity(WORLD_CITIES, cityId) : null;
  const wildArea=city ? (ADVENTURE_WILD_AREAS.find((area)=>area.faction===city.faction)||null) : null;
  const map=city ? { ...city, name: city.city, wildArea, areaB: wildArea?.name || city.areaB } : MAPS[Math.max(0,Math.min(3,stage))];
  const cityMode=Boolean(city);
  const maxCityZ=cityMode?ADVENTURE_WORLD_CITY_BOUNDS.maxZ:ADVENTURE_WORLD_CITY_BOUNDS.legacyMaxZ;
  const braciombraMode=city?.id==="demone";
  const scene=new THREE.Scene();scene.background=new THREE.Color(map.sky);scene.fog=new THREE.Fog(map.fog,42,128);
  const underwaterSkyStars=[];
  const underwaterWaterClouds=[];
  const districtSkyClouds=[];
  const camera=new THREE.PerspectiveCamera(58,host.clientWidth/host.clientHeight,.1,120);
  const renderProfile=getAdventureRenderProfile({width:window.innerWidth,devicePixelRatio:window.devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory});const renderer=new THREE.WebGLRenderer({antialias:renderProfile.antialias,powerPreference:"high-performance"});renderer.setPixelRatio(renderProfile.pixelRatio);renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight("#e6f4ff","#38583b",1.85));
  const sun=new THREE.DirectionalLight(stage===3?"#e2d4ff":"#fff0d6",2.65);sun.position.set(-12,20,8);sun.castShadow=!renderProfile.constrained;sun.shadow.mapSize.set(renderProfile.shadowMapSize,renderProfile.shadowMapSize);sun.shadow.camera.left=-28;sun.shadow.camera.right=28;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-30;sun.shadow.bias=-.00035;scene.add(sun);
  const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85}),groundMat=mat(map.ground),pathMat=mat(map.path);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(cityMode?(braciombraMode?380:190):130,cityMode?(braciombraMode?440:220):130),groundMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  // Terreno continuo: niente nastri/strisce 2D sovrapposti al suolo.
  const groundRaycaster=new THREE.Raycaster();
  const walkableSurfaces=[ground];
  const getGroundHeight=(x,z)=>{
   groundRaycaster.set(new THREE.Vector3(x,30,z),new THREE.Vector3(0,-1,0));
   const hits=groundRaycaster.intersectObjects(walkableSurfaces,false);
   return hits.length?hits[0].point.y:0;
  };
  const trunk=mat("#765036"),leaf=mat(cityMode && city.biome==="cloud"?"#dcebf5":cityMode && city.biome==="candy"?"#d88fbd":stage===3?"#4b456c":"#42834b"),leaf2=mat(cityMode?city.accent:stage===3?"#6d5b91":"#6ca45c"),stone=mat(stage===3?"#776a9e":"#9a9885"),roof=mat(cityMode?city.accent:"#8b5540");
  const colliders=[],climbableSurfaces=[],fishingSpots=[],lanterns=[],torchTargets=[],interactables=[],markers=[],modelBillboards=[],remoteAvatars=new Map(),arabniteJarTargets=[],candyShots=[];
  const houseReservations=[],sognatoreReservations=[];
  const districtGuidesRegistered=new Set();
  let districtGuideRosterId=null;
  let pendingWildSognatori=[];
  function tree(x,z,s=1){
   const t=new THREE.Mesh(new THREE.CylinderGeometry(.16*s,.3*s,1.65*s,9),trunk);t.position.set(x,.82*s,z);t.castShadow=true;scene.add(t);
   const branch=new THREE.Mesh(new THREE.CylinderGeometry(.07*s,.1*s,.8*s,7),trunk);branch.position.set(x+.28*s,1.35*s,z);branch.rotation.z=-.55;scene.add(branch);
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5,cluster=new THREE.Mesh(new THREE.IcosahedronGeometry((.72+(i%2)*.12)*s,1),i%2?leaf:leaf2);cluster.position.set(x+Math.cos(a)*.48*s,(1.75+(i%3)*.35)*s,z+Math.sin(a)*.42*s);cluster.scale.y=1.12;cluster.castShadow=true;scene.add(cluster)}
   const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.78*s,1),leaf2);crown.position.set(x,2.55*s,z);crown.castShadow=true;scene.add(crown);
   colliders.push({x,z,r:1.05*s});
  }
  // Arabnite ha una flora desertica propria, con silhouette alternate e riconoscibili.
  function arabniteVegetation(x,z,s=1,variant=0){
   const greens=["#4f9b58","#65a85d","#3f8750","#79a85b","#568b49"];
   const cactusGreen=mat(greens[variant%5]),cactusLight=mat("#a8c96d"),flower=mat(variant%2?"#f28a62":"#f5c45d"),bark=mat("#79513a"),fruit=mat("#d94f83");
   const add=(geometry,material,px,py,pz,rz=0)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x+px*s,py*s,z+pz*s);mesh.rotation.z=rz;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;};
   if(variant%5===0){
    add(new THREE.CylinderGeometry(.34,.48,3.1,9),cactusGreen,0,1.55,0);
    add(new THREE.SphereGeometry(.35,10,8),cactusGreen,0,3.08,0);
    for(const side of [-1,1]){add(new THREE.CylinderGeometry(.14,.18,1.05,8),cactusGreen,side*.42,1.95,0,side*.58);add(new THREE.CylinderGeometry(.14,.16,.7,8),cactusGreen,side*.68,2.38,0,side*.12);}
    add(new THREE.SphereGeometry(.13,8,8),flower,0,3.25,0);
   }else if(variant%5===1){
    for(const [px,py,rz] of [[0,.85,0],[-.55,1.25,-.22],[.55,1.3,.2],[0,1.7,.08]]){const pad=add(new THREE.SphereGeometry(.52,10,8),cactusGreen,px,py,0,rz);pad.scale.set(.72,1.05,.24);}
    for(const [px,py] of [[-.58,1.7],[.52,1.75],[.08,2.25]])add(new THREE.SphereGeometry(.11,8,8),fruit,px,py,-.2);
   }else if(variant%5===2){
    const barrel=add(new THREE.SphereGeometry(.88,12,10),cactusGreen,0,.88,0);barrel.scale.set(.9,1.12,.9);
    for(let rib=0;rib<9;rib++){const a=rib*Math.PI*2/9;add(new THREE.CylinderGeometry(.018,.018,1.35,5),cactusLight,Math.cos(a)*.77,.9,Math.sin(a)*.77);}
    add(new THREE.SphereGeometry(.22,10,8),flower,0,1.83,0);
   }else if(variant%5===3){
    for(let blade=0;blade<9;blade++){const a=blade*Math.PI*2/9,leafMesh=add(new THREE.ConeGeometry(.19,1.9,5),blade%2?cactusGreen:cactusLight,Math.cos(a)*.42,.82,Math.sin(a)*.42,Math.cos(a)*.55);leafMesh.rotation.x=Math.sin(a)*.55;}
    add(new THREE.ConeGeometry(.18,.55,6),flower,0,1.85,0);
   }else{
    add(new THREE.CylinderGeometry(.2,.34,2.5,7),bark,0,1.25,0,.08);
    for(let frond=0;frond<7;frond++){const a=frond*Math.PI*2/7,branch=add(new THREE.ConeGeometry(.22,1.75,5),cactusGreen,Math.cos(a)*.66,2.55,Math.sin(a)*.66,Math.cos(a)*.7);branch.rotation.x=Math.sin(a)*.55;}
    for(let date=0;date<4;date++)add(new THREE.SphereGeometry(.12,8,8),fruit,Math.cos(date*1.6)*.28,2.15,Math.sin(date*1.6)*.28);
   }
   colliders.push({x,z,r:.78*s});
  }
  function building(x,z){
   const firstHouseObjectIndex=scene.children.length;
   const faction=city?.faction||"Umano";
   const palette={
    Nuvola:{wall:"#dcebf5",trim:"#8ca1a5",wood:"#607d91",roof:"#f7fbff"},
    Natura:{wall:"#8fae78",trim:"#d4c38b",wood:"#654b34",roof:"#456c43"},
    Robot:{wall:"#718b98",trim:"#b8d7d9",wood:"#344d5c",roof:"#3b5968"},
    Demone:{wall:"#6c4147",trim:"#d58b65",wood:"#402b31",roof:"#34252d"},
    Marino:{wall:"#76aeb1",trim:"#d0eee4",wood:"#315a67",roof:"#2d7888"},
    Mago:{wall:"#655b86",trim:"#d9c9f3",wood:"#3e3459",roof:"#483c69"},
    Luce:{wall:"#e4d59b",trim:"#fff1bb",wood:"#80653d",roof:"#b89b55"},
    Dolce:{wall:"#d7a1bd",trim:"#ffe5ed",wood:"#83536f",roof:"#a96691"},
    Orso:{wall:"#947858",trim:"#e2c99a",wood:"#513e2e",roof:"#65513c"},
    Salato:{wall:"#e7b9b0",trim:"#fff0e8",wood:"#9c625d",roof:"#c98279"},
    Umano:{wall:"#e7d6b3",trim:"#a9784b",wood:"#60432e",roof:"#8b5540"},
    Arabnite:{wall:"#d5a56d",trim:"#f4d18c",wood:"#70452f",roof:"#b56d45"},
    Amaro:{wall:"#a9b88c",trim:"#f1d4a0",wood:"#654b34",roof:"#6b8758"}
   }[faction]||{wall:"#e7d6b3",trim:"#a9784b",wood:"#60432e",roof:city?.accent||"#8b5540"};
   const wall=mat(palette.wall),trim=mat(palette.trim),wood=mat(palette.wood),roofMat=mat(palette.roof),glass=new THREE.MeshStandardMaterial({color:"#f8e9b5",emissive:"#d68d3e",emissiveIntensity:.24,roughness:.3});
   // Materials used by the biome-specific facade details below.
   const accent=mat(city?.accent||palette.trim),dark=mat("#3a302b"),glow=new THREE.MeshStandardMaterial({color:city?.accent||palette.trim,emissive:city?.accent||palette.trim,emissiveIntensity:.72,roughness:.3});
   const foundation=new THREE.Mesh(new THREE.BoxGeometry(4.35,.42,4.35),stone);foundation.position.set(x,.22,z);scene.add(foundation);
   const wallSection=(width,height,depth,px,py,pz)=>{const part=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),wall);part.position.set(px,py,pz);part.castShadow=true;part.receiveShadow=true;scene.add(part);};
   wallSection(4,3,.2,x,1.72,z-1.9);
   wallSection(.2,3,3.8,x-1.9,1.72,z);
   wallSection(.2,3,3.8,x+1.9,1.72,z);
   wallSection(1.2,3,.2,x-1.4,1.72,z+1.9);
   wallSection(1.2,3,.2,x+1.4,1.72,z+1.9);
    // Moci-Moci can adhere to the exterior walls of every house.
    climbableSurfaces.push({x,z,r:3.35,height:3.7});
   const roofGeometry=faction==="Nuvola"?new THREE.ConeGeometry(3.05,2.1,6):faction==="Robot"?new THREE.CylinderGeometry(2.85,3.1,1.1,8):faction==="Demone"?new THREE.ConeGeometry(3.15,2.5,4):new THREE.ConeGeometry(3.15,1.95,4);
   const r=new THREE.Mesh(roofGeometry,roofMat);r.rotation.y=Math.PI/4;r.position.set(x,faction==="Robot"?3.8:4.15,z);r.castShadow=true;scene.add(r);
   const eave=new THREE.Mesh(new THREE.BoxGeometry(4.65,.18,4.65),trim);eave.position.set(x,3.18,z);scene.add(eave);
   const door=new THREE.Mesh(new THREE.BoxGeometry(1.48,2.1,.14),wood);door.position.set(x,1.15,z+2.02);door.rotation.y=0;door.castShadow=true;scene.add(door);const doorHandle=new THREE.Mesh(new THREE.SphereGeometry(.075,10,8),glow);doorHandle.position.set(x+.48,1.12,z+2.12);scene.add(doorHandle);
   const doorPostLeft=new THREE.Mesh(new THREE.BoxGeometry(.14,2.45,.18),trim);doorPostLeft.position.set(x-.84,1.225,z+2.02);scene.add(doorPostLeft);
   const doorPostRight=new THREE.Mesh(new THREE.BoxGeometry(.14,2.45,.18),trim);doorPostRight.position.set(x+.84,1.225,z+2.02);scene.add(doorPostRight);
   const doorHeader=new THREE.Mesh(new THREE.BoxGeometry(1.8,.18,.18),trim);doorHeader.position.set(x,2.55,z+2.02);scene.add(doorHeader);
   for(const wx of [x-1.22,x+1.22]){const frame=new THREE.Mesh(new THREE.BoxGeometry(.82,1.05,.14),trim);frame.position.set(wx,1.95,z+2.08);scene.add(frame);const pane=new THREE.Mesh(new THREE.BoxGeometry(.62,.82,.08),glass);pane.position.set(wx,1.95,z+2.17);scene.add(pane);for(const side of [-1,1]){const shutter=new THREE.Mesh(new THREE.BoxGeometry(.18,.95,.12),wood);shutter.position.set(wx+side*.52,1.95,z+2.12);scene.add(shutter)}}
   if(faction==="Nuvola"){for(let side of [-1,1]){const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,3.8,8),trim);pillar.position.set(x+side*2.15,1.9,z);scene.add(pillar);}}
   else if(faction==="Robot"){const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.06,.12,1.5,8),trim);antenna.position.set(x,5,z);scene.add(antenna);const orb=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),glass);orb.position.set(x,5.8,z);scene.add(orb);}
   else if(faction==="Natura"){for(let side of [-1,1]){const vine=new THREE.Mesh(new THREE.TorusGeometry(.8,.08,6,16),leaf);vine.position.set(x+side*1.9,2.7,z+1.9);scene.add(vine);}}
   else if(faction==="Demone"){const spike=new THREE.Mesh(new THREE.ConeGeometry(.3,1.1,5),roofMat);spike.position.set(x,5.2,z);scene.add(spike);}
   const chimney=new THREE.Mesh(new THREE.BoxGeometry(.55,1.1,.6),trim);chimney.position.set(x+1.15,4.1,z-.65);scene.add(chimney);
   // City-specific architecture: each faction gets a distinct silhouette and readable facade details.
   const facade=(geometry,material,px,py,pz,rotationY=0)=>{const part=new THREE.Mesh(geometry,material);part.position.set(px,py,pz);part.rotation.y=rotationY;part.castShadow=true;part.receiveShadow=true;scene.add(part);return part;};
   const front=z+2.18;
   if(city?.biome==="cloud"){
    // Altacielo: elevated terraces, slender supports and wind vanes.
    for(const side of [-1,1]){facade(new THREE.CylinderGeometry(.13,.2,3.55,8),trim,x+side*2.08,1.9,z);facade(new THREE.BoxGeometry(.72,.12,.16),wood,x+side*2.08,3.5,z);}
    facade(new THREE.TorusGeometry(.42,.075,8,20),glass,x,5.25,z-.15,Math.PI/2);
    facade(new THREE.BoxGeometry(1.7,.12,.48),trim,x,4.85,z-.3);
   }else if(city?.biome==="circuit"){
    // Ferrovia: exposed power rails, glowing core and mechanical roof hardware.
    for(let side of [-1,1]){facade(new THREE.BoxGeometry(.16,2.45,.16),trim,x+side*1.72,1.85,front+.08);facade(new THREE.BoxGeometry(.38,.12,.2),glass,x+side*1.72,2.85,front+.18);}
    facade(new THREE.BoxGeometry(2.35,.2,.16),wood,x,2.95,front+.12);
    facade(new THREE.CylinderGeometry(.34,.34,.18,12),glass,x,4.95,z,Math.PI/2);
    facade(new THREE.TorusGeometry(.48,.07,8,20),trim,x,4.95,z,Math.PI/2);
   }else if(city?.biome==="lava"){
    // Braciombra: heavy basalt buttresses and a visible furnace glow.
    for(const side of [-1,1]){facade(new THREE.BoxGeometry(.42,2.65,.42),wood,x+side*2.05,1.55,front-.05);facade(new THREE.ConeGeometry(.34,.72,5),roofMat,x+side*2.05,3.15,front-.05);}
    facade(new THREE.BoxGeometry(.12,.72,1.35),dark,x+2.08,1.55,z);
    facade(new THREE.BoxGeometry(.08,.38,.9),glow,x+2.16,1.55,z);
    facade(new THREE.ConeGeometry(.38,.85,6),glow,x,5.15,z-.25);
   }else if(city?.biome==="forest"||city?.biome==="coffee"){
    // Verdelume and Amargenta: timber framing, living vines and planted window boxes.
    for(const side of [-1,1]){facade(new THREE.BoxGeometry(.16,2.9,.16),wood,x+side*1.85,1.7,front+.12);facade(new THREE.BoxGeometry(1.9,.13,.16),wood,x,2.95,front+.12);}
    for(const wx of [x-1.22,x+1.22]){facade(new THREE.BoxGeometry(.95,.18,.42),wood,wx,1.32,front+.22);for(let leafIndex=0;leafIndex<3;leafIndex++)facade(new THREE.IcosahedronGeometry(.16,0),leaf,wx-.28+leafIndex*.28,1.52,front+.27);}
    if(city?.biome==="coffee"){facade(new THREE.CylinderGeometry(.22,.28,.7,8),wood,x+1.25,4.45,z-.7);facade(new THREE.SphereGeometry(.2,10,8),glow,x+1.25,4.85,z-.7);}
   }else if(city?.biome==="ocean"){
    // Marequieto: maritime timber porch, round portholes and mooring posts.
    facade(new THREE.BoxGeometry(4.5,.22,1.15),wood,x,.22,front+.45);
    for(const side of [-1,1]){facade(new THREE.CylinderGeometry(.11,.14,1.35,8),trim,x+side*2.05,.72,front+.65);facade(new THREE.TorusGeometry(.3,.07,8,20),trim,x+side*1.22,2.55,front+.16,Math.PI/2);}
    facade(new THREE.BoxGeometry(1.45,.16,.28),accent,x,3.38,front+.1);
   }else if(city?.biome==="desert"){
    // Arabnite: warm bazaar facade, domed roof and striped merchant awning.
    facade(new THREE.SphereGeometry(1.35,16,10,0,Math.PI*2,0,Math.PI/2),roofMat,x,4.05,z);
    facade(new THREE.BoxGeometry(3.35,.22,.85),trim,x,2.95,front+.42);
    for(let stripe=0;stripe<5;stripe++)facade(new THREE.BoxGeometry(.58,.24,.9),stripe%2?roofMat:accent,x-1.16+stripe*.58,2.95,front+.46);
    facade(new THREE.CylinderGeometry(.12,.12,.8,8),trim,x,5.15,z-.15);
    facade(new THREE.SphereGeometry(.2,10,8),glass,x,5.6,z-.15);
   }else if(city?.biome==="candy"){
    // Zuccherìa: confectionery shopfront, rounded icing trim and candy finials.
    facade(new THREE.BoxGeometry(4.55,.3,.28),trim,x,3.35,front+.15);
    for(let candyIndex=0;candyIndex<5;candyIndex++){const candy=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),candyIndex%2?glass:accent);candy.position.set(x-1.7+candyIndex*.85,3.62,front+.2);scene.add(candy);}
    facade(new THREE.CylinderGeometry(.1,.1,.9,8),wood,x,4.9,z-.15);
    facade(new THREE.SphereGeometry(.48,12,10),glow,x,5.45,z-.15);
   }else if(city?.biome==="sun"){
    // Auroria: mirrored sun panels and a bright central crest.
    for(const side of [-1,1]){const panel=facade(new THREE.BoxGeometry(1.05,.12,1.35),glass,x+side*1.25,3.85,z-.35,side*.28);panel.material=glass;}
    facade(new THREE.TorusGeometry(.55,.09,8,24),glow,x,4.85,z-.2,Math.PI/2);
    facade(new THREE.SphereGeometry(.28,12,10),accent,x,4.85,z-.2);
   }else if(city?.biome==="mountain"||city?.biome==="crystal"){
    // Zannaforte and Salmastra: stone buttresses and mineral roof spires.
    for(const side of [-1,1]){facade(new THREE.ConeGeometry(.42,2.1,5),stone,x+side*2.05,1.15,front+.05);facade(new THREE.OctahedronGeometry(.42),glow,x+side*1.65,4.45,z-.3);}
    facade(new THREE.BoxGeometry(4.45,.24,.32),trim,x,3.35,front+.1);
   }else if(city?.biome==="prairie"){
    // Crocevia: welcoming guild-house frontage with timber braces, notice board and travel pennants.
    for(const side of [-1,1]){facade(new THREE.BoxGeometry(.2,2.8,.2),wood,x+side*1.82,1.7,front+.16);facade(new THREE.BoxGeometry(.95,.14,.16),trim,x+side*1.35,2.95,front+.16);}
    facade(new THREE.BoxGeometry(1.75,.72,.16),wood,x,2.88,front+.2);
    facade(new THREE.BoxGeometry(1.42,.48,.08),glass,x,2.88,front+.3);
    facade(new THREE.BoxGeometry(3.55,.18,.9),trim,x,3.35,front+.48);
    for(let pennant=0;pennant<3;pennant++){const flag=facade(new THREE.ConeGeometry(.28,.62,3),pennant%2?accent:roofMat,x+(pennant-1)*.72,4.35,z-.2);flag.rotation.z=Math.PI;}
   }else if(city?.biome==="arcane"){
    // Arcania: rune arch and levitating-looking crystal crown.
    facade(new THREE.TorusGeometry(.78,.11,10,28),glow,x,3.05,front+.18,Math.PI/2);
    facade(new THREE.OctahedronGeometry(.48),glass,x,5.05,z-.2);
    for(const side of [-1,1])facade(new THREE.SphereGeometry(.16,10,8),accent,x+side*1.85,3.75,front+.1);
   }else{
    // Crocevia and the remaining town architecture: timber sign and covered porch.
    facade(new THREE.BoxGeometry(2.25,.72,.16),wood,x,3.8,front+.18);
    facade(new THREE.BoxGeometry(2.05,.08,.08),trim,x,4.12,front+.28);
    facade(new THREE.BoxGeometry(3.5,.16,1.05),trim,x,3.25,front+.5);
    for(const side of [-1,1])facade(new THREE.CylinderGeometry(.09,.12,1.35,8),wood,x+side*1.55,2.55,front+.82);
   }
   scene.children.slice(firstHouseObjectIndex).forEach((object)=>{if(object.isMesh)object.userData.skipAutoWorldCollision=true;});
   colliders.push(...getAdventureHouseCollisionFootprints(x,z));
   houseReservations.push({x,z,r:3.8});
  }
  const ARABNITE_EXCLUDED_RESIDENTS=new Set(["pingcake","zibelle","cardinero","muccanza","talamos","lattelo"]);
  function isExcludedArabniteSognatore(character){
   if(city?.id!=="arabnite")return false;
   const identity=[character?.id,character?.nome,character?.name,character?.sognatoreName].map(value=>String(value||"").toLowerCase()).join(" ");
   return [...ARABNITE_EXCLUDED_RESIDENTS].some(name=>identity.includes(name));
  }
  function addNpc(id,name,x,z,bodyColor,hatColor,dialogue,type="npc",metadata={}){
   if(metadata.cityId==="arabnite"&&isExcludedArabniteSognatore({id,name,nome:name}))return null;
   // Gli NPC sono Sognatori reali: scegli una piazzola libera prima di creare mesh e interazioni.
   const normalizedId=String(id||"").toLowerCase();
   const namedMatch=ROSTER.find(character=>{
    const characterId=String(character.id||"").toLowerCase();
    return characterId && (normalizedId===characterId || normalizedId.includes(characterId));
   });
   let hash=0;for(let i=0;i<normalizedId.length;i++)hash=(hash*31+normalizedId.charCodeAt(i))>>>0;
   const isDistrictGuide=metadata.isDistrictGuide===true;
   const districtId=metadata.cityId||city?.id||null;
   if(isDistrictGuide&&districtId&&districtGuidesRegistered.has(districtId))return null;
   const guideMatch=isDistrictGuide
    ?ROSTER.find(character=>character.id===districtGuideRosterId||character.nome===metadata.traveler||character.nome===name)
    :null;
   const factionRoster=metadata.faction?ROSTER.filter(character=>character.tipo===metadata.faction):ROSTER;
   const eligibleRoster=isDistrictGuide
    ?(guideMatch?[guideMatch]:factionRoster)
    :factionRoster.filter(character=>character.id!==districtGuideRosterId);
   const availableRoster=eligibleRoster.length?eligibleRoster:ROSTER.filter(character=>character.id!==districtGuideRosterId);
   const sognatore=guideMatch||(!isDistrictGuide&&namedMatch?.id!==districtGuideRosterId?namedMatch:null)||availableRoster[hash%Math.max(1,availableRoster.length)]||ROSTER.find(character=>character.id!==districtGuideRosterId)||ROSTER[0];
   const npcSpawn=cityMode?findSafeAdventureSognatoreSpawn({x,z},colliders.concat(houseReservations,sognatoreReservations),{radius:1.35,minX:-31,maxX:31,minZ:-70,maxZ:16,maxSearchRadius:7.5}):{x,z};
   const npcX=npcSpawn?.x??x,npcZ=npcSpawn?.z??z;
   const npcCollider={x:npcX,z:npcZ,r:1.05};
   const npc=new THREE.Group();npc.position.set(npcX,0,npcZ);scene.add(npc);
   const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.2),new THREE.MeshBasicMaterial({color:type==="resident-quest"?"#a8e7a7":"#ffe19a"}));
   marker.position.set(npcX,3.15,npcZ);marker.userData.baseY=3.15;scene.add(marker);markers.push(marker);
   const glow=new THREE.PointLight("#e9c477",.65,5);glow.position.set(npcX,1.25,npcZ);scene.add(glow);
   const registerSognatore=(model)=>{
    if(!model||!running){if(model)disposeAdventureModel(model);return;}
    npc.add(model);
    modelBillboards.push({group:npc,phase:(hash%100)*.071,model,homeX:npcX,homeZ:npcZ,behavior:"wander",collider:npcCollider});
   };
   const loadArtwork=()=>{
    if(!sognatore?.img)return;
    new THREE.TextureLoader().load(sognatore.img,texture=>{
     if(!running){texture.dispose();return;}
     texture.colorSpace=THREE.SRGBColorSpace;
     const model=createSognatoreRiggedModel(THREE,sognatore,{targetHeight:1.9,artworkTexture:texture});
     if(model)registerSognatore(model);
     else texture.dispose();
    },undefined,()=>{});
   };
   if(sognatore&&isAdventureGLBCharacter(sognatore.id)){
    loadAdventureGLBModel(sognatore.id,{targetHeight:1.9})
     .then(registerSognatore)
     .catch(loadArtwork);
   }else loadArtwork();
   const speciesIndex=ROSTER.findIndex(character=>character.id===sognatore?.id);
   interactables.push({type,id,name:sognatore?.nome||name,dialogue,position:npc.position,rosterId:sognatore?.id,speciesNumber:speciesIndex>=0?speciesIndex+1:null,speciesCode:speciesIndex>=0?"#"+String(speciesIndex+1).padStart(3,"0"):null,...metadata,traveler:sognatore?.nome||metadata.traveler});
   colliders.push(npcCollider);
   if(cityMode)sognatoreReservations.push({x:npcX,z:npcZ,r:1.4});
   if(isDistrictGuide&&districtId)districtGuidesRegistered.add(districtId);
   return sognatore?.nome||name;
  }
  function addChest(id,name,x,z,dialogue,metadata={}){
   const chest=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(1.2,.68,.86),mat("#80502f")),lid=new THREE.Mesh(new THREE.BoxGeometry(1.2,.34,.9),mat("#b77c43")),bands=mat("#e7c77f");
   body.position.y=.42;lid.position.y=.86;lid.castShadow=true;body.castShadow=true;
   const band=new THREE.Mesh(new THREE.BoxGeometry(.14,.95,.92),bands);band.position.set(0,.63,0);chest.add(body,lid,band);
   const lock=new THREE.Mesh(new THREE.BoxGeometry(.22,.26,.08),mat("#f0d48b"));lock.position.set(0,.65,.48);chest.add(lock);
   chest.position.set(x,0,z);scene.add(chest);
   const m=new THREE.Mesh(new THREE.OctahedronGeometry(.2),new THREE.MeshBasicMaterial({color:"#a8f0bd"}));m.position.set(x,1.55,z);m.userData.baseY=1.55;scene.add(m);markers.push(m);
   interactables.push({type:"treasure",id,name,dialogue,position:chest.position,...metadata});colliders.push({x,z,r:.78});
  }
  function addTorsoGraffiti(activeCity){
   if(!activeCity?.id)return;
   const districtIndex=ADVENTURE_WORLD_CITY_OPTIONS.findIndex((district)=>district.id===activeCity.id);
   if(districtIndex<0)return;
   const spots=[[-17,-42],[17,-43],[-19,-18],[19,-19],[-14,12],[14,12],[0,-50],[-22,-3],[22,-4],[-8,-34],[8,-35],[-20,-51],[20,-52]];
   const [x,z]=spots[districtIndex];
   const found=torsoGraffitiDistrictsFoundRef.current.includes(activeCity.id);
   const wall=new THREE.Group();
   const stoneWall=new THREE.Mesh(new THREE.BoxGeometry(2.35,2.1,.28),new THREE.MeshStandardMaterial({color:activeCity.id==="marino"?"#315a67":"#39343b",roughness:.92}));
   stoneWall.position.y=1.15;stoneWall.castShadow=true;stoneWall.userData.skipAutoWorldCollision=true;wall.add(stoneWall);
   const frame=new THREE.Mesh(new THREE.BoxGeometry(1.72,1.52,.08),new THREE.MeshStandardMaterial({color:"#17191d",roughness:.9}));
   frame.position.set(0,1.16,.19);wall.add(frame);
   const graffitiTexture=new THREE.TextureLoader().load("/images/torso-graffiti.png");
   graffitiTexture.colorSpace=THREE.SRGBColorSpace;
   const graffitiMaterial=new THREE.MeshBasicMaterial({map:graffitiTexture,transparent:true,alphaTest:.02,opacity:found?.42:1,side:THREE.DoubleSide,depthWrite:false});
   const graffiti=new THREE.Mesh(new THREE.PlaneGeometry(1.48,1.43),graffitiMaterial);
   graffiti.position.set(0,1.18,.255);wall.add(graffiti);
   wall.position.set(x,0,z);scene.add(wall);colliders.push({x,z,r:.9});
   const interactionGroup=new THREE.Group();interactionGroup.visible=!found;scene.add(interactionGroup);
   torsoGraffitiGroupsRef.current.set(activeCity.id,{material:graffitiMaterial,interactionGroup});
   interactables.push({type:"torso-graffiti",id:"torso-graffiti-"+activeCity.id,name:"Graffiti nascosto",dialogue:"Hai trovato un segno arancione nascosto. Interagisci per registrarlo nella caccia a Torso.",cityId:activeCity.id,city:activeCity.city,position:new THREE.Vector3(x,0,z+1.15),group:interactionGroup});
  }
  function addGate(x,z){
   for(const px of [x-3.2,x+3.2]){const base=new THREE.Mesh(new THREE.CylinderGeometry(.72,.82,.38,10),stone);base.position.set(px,.2,z);scene.add(base);const c=new THREE.Mesh(new THREE.CylinderGeometry(.42,.58,4.1,12),stone);c.position.set(px,2.35,z);c.castShadow=true;scene.add(c);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.22,12),roof);cap.position.set(px,4.42,z);scene.add(cap);colliders.push({x:px,z,r:1})}
   const lintel=new THREE.Mesh(new THREE.BoxGeometry(7.5,.85,.95),stone);lintel.position.set(x,4.2,z);lintel.castShadow=true;scene.add(lintel);
   const inner=new THREE.Mesh(new THREE.TorusGeometry(2.15,.18,14,56),new THREE.MeshStandardMaterial({color:stage===3?"#d7aaff":"#8fe7d2",emissive:stage===3?"#a45ce8":"#43cba8",emissiveIntensity:1.15,roughness:.25}));inner.position.set(x,2.6,z);scene.add(inner);
   const rune=new THREE.Mesh(new THREE.TorusGeometry(1.72,.045,8,48),new THREE.MeshBasicMaterial({color:"#fff0c6"}));rune.position.set(x,2.6,z+.04);scene.add(rune);
   const portalLight=new THREE.PointLight(stage===3?"#bd91ff":"#7cebd2",2.2,12);portalLight.position.set(x,2.7,z);scene.add(portalLight);
   if(stage<3)interactables.push({type:"portal",id:"runeGate-"+stage,name:"Porta delle Rune",dialogue:"Questa Porta delle Rune collega le aree dell’Avventura. Per spostarti liberamente tra i 13 distretti usa i portali di teletrasporto dedicati.",targetStage:stage+1,position:new THREE.Vector3(x,0,z)});
  }
  function addWildSognatore(sognatore,index,total){
   if(isExcludedArabniteSognatore(sognatore))return;
   const braciombraHabitatSpawns={shoboshi:{x:-47,z:-112},pepe:{x:47,z:-112},cenere:{x:0,z:-137}};
   const angle=index*2.399,ring=24+(index%4)*3.2;
   const preferred=city?.id==="demone"&&braciombraHabitatSpawns[sognatore.id]
    ? braciombraHabitatSpawns[sognatore.id]
    : {x:Math.cos(angle)*ring,z:-29+Math.sin(angle)*ring};
   const spawn=findSafeAdventureSognatoreSpawn(preferred,colliders.concat(houseReservations,sognatoreReservations),{radius:3.1,minX:city?.id==="demone"?-68:-31,maxX:city?.id==="demone"?68:31,minZ:city?.id==="demone"?-154:-70,maxZ:city?.id==="demone"?35:15,maxSearchRadius:city?.id==="demone"?48:34});
   if(!spawn){console.warn("[Sognatori Avventura 3D] Nessuna piazzola libera per",sognatore.id);return;}
   const {x,z}=spawn;
   const wildCollider={x,z,r:1.25};
   const habitat=getLegacySognatoreHabitat(sognatore.id,city?.faction,index);
   if(habitat){
    // Habitat 3D con forme fisiche: nessuna grafica piatta o testo stampato sul terreno.
    const habitatBase=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.55,.22,12),stone);habitatBase.position.set(x,.12,z+1.5);scene.add(habitatBase);
    const habitatAccent=new THREE.MeshStandardMaterial({color:city.accent,emissive:city.accent,emissiveIntensity:.22,roughness:.42});
    if(["cloud","crystal","mountain"].includes(city.biome)){
     for(let k=0;k<3;k++){const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.42+k*.12),habitatAccent);crystal.position.set(x+(k-1)*.62,.65+(k%2)*.25,z+1.5);crystal.scale.y=1.5;scene.add(crystal);}
    }else if(["forest","coffee"].includes(city.biome)){
     const stem=new THREE.Mesh(new THREE.CylinderGeometry(.09,.16,.9,7),trunk);stem.position.set(x,.55,z+1.5);scene.add(stem);
     for(let k=0;k<3;k++){const bloom=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,1),k%2?leaf:habitatAccent);bloom.position.set(x+(k-1)*.48,1.1+(k%2)*.2,z+1.5);scene.add(bloom);}
    }else{
     const ring=new THREE.Mesh(new THREE.TorusGeometry(.9,.1,8,24),habitatAccent);ring.rotation.x=Math.PI/2;ring.position.set(x,.32,z+1.5);scene.add(ring);
     const orb=new THREE.Mesh(new THREE.SphereGeometry(.38,14,12),habitatAccent);orb.position.set(x,.95,z+1.5);scene.add(orb);
    }
   }
   const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
   const label=new THREE.Mesh(new THREE.OctahedronGeometry(.13),new THREE.MeshBasicMaterial({color:"#c8f2b5"}));label.position.set(0,2.25,0);scene.add(label);markers.push(label);
   const wildBehavior=()=>{const id=String(sognatore.id||"").toLowerCase();if(["piocino","nina","dragociocco","fierononno","pepe"].includes(id))return "fly";if(["talpitrippa","fourmori"].includes(id))return "dig";if(["moci-moci","pequeno","cenere"].includes(id))return "hop";if(["lumen","ring-ape","aragostino"].includes(id))return "stalk";if(["trix","sparkly","adlimago"].includes(id))return "spin";if(["gunvallo","sanlegno"].includes(id))return "sway";if(["deb","long"].includes(id))return "patrol";return ({Nuvola:"fly",Dolce:"hop",Robot:"patrol",Marino:"stalk",Natura:"sway",Luce:"fly",Orso:"stalk",Demone:"patrol"})[sognatore.tipo]||"wander";};
   const registerWildModel=(sognatoreModel)=>{group.add(sognatoreModel);modelBillboards.push({group,phase:index*.73,model:sognatoreModel,homeX:x,homeZ:z,behavior:wildBehavior(),collider:wildCollider});};
   if(isAdventureGLBCharacter(sognatore.id)){
    loadAdventureGLBModel(sognatore.id,{targetHeight:1.9}).then((sognatoreModel)=>{if(!running){disposeAdventureModel(sognatoreModel);return;}registerWildModel(sognatoreModel);}).catch(()=>{if(!running||!sognatore.img)return;new THREE.TextureLoader().load(sognatore.img,(texture)=>{if(!running){texture.dispose();return;}texture.colorSpace=THREE.SRGBColorSpace;const fallback=createSognatoreRiggedModel(THREE,sognatore,{targetHeight:1.9,artworkTexture:texture});if(fallback)registerWildModel(fallback);else texture.dispose();},undefined,()=>{});});
   }else if(sognatore.img){new THREE.TextureLoader().load(sognatore.img,(texture)=>{if(!running){texture.dispose();return;}texture.colorSpace=THREE.SRGBColorSpace;const sognatoreModel=createSognatoreRiggedModel(THREE,sognatore,{targetHeight:1.9,artworkTexture:texture});if(sognatoreModel)registerWildModel(sognatoreModel);else{material.map=texture;material.needsUpdate=true;}},undefined,()=>{});}
   const characterDialogue=getAdventureSognatoreDialogue(sognatore)||sognatore.nome+" ti osserva in silenzio: avvicinati per conoscerlo.";
   interactables.push({type:"wild-sognatore",id:"wild-"+sognatore.id,name:sognatore.nome,dialogue:characterDialogue+" Il suo habitat è "+(habitat?.loreSite||habitat?.habitatId||"un sentiero selvaggio")+".",rosterId:sognatore.id,recruitable:true,faction:sognatore.tipo||sognatore.fazione,cityId:city?.id,habitatId:habitat?.habitatId||null,habitatLoreSite:habitat?.loreSite||null,position:group.position});
   sognatoreReservations.push({x,z,r:3.1});
   colliders.push(wildCollider);
  }
  function addSkySognatore(sognatore,index,total){
   if(!sognatore)return;
   const angle=index*Math.PI*2/Math.max(1,total)+(city?.id==="natura"?.7:0);
   const radius=18+(index%3)*5.5;
   const homeX=Math.cos(angle)*radius,homeZ=-27+Math.sin(angle)*radius;
   const group=new THREE.Group();group.position.set(homeX,7+(index%3)*1.15,homeZ);scene.add(group);
   const registerSkyModel=(model)=>{
    if(!model||!running){if(model)disposeAdventureModel(model);return;}
    group.add(model);
    modelBillboards.push({group,phase:index*.91,model,homeX,homeY:6.4+(index%3)*1.2,homeZ,behavior:"sky-fly",collider:null});
   };
   const loadArtwork=()=>{
    if(!sognatore.img)return;
    new THREE.TextureLoader().load(sognatore.img,(texture)=>{
     if(!running){texture.dispose();return;}
     texture.colorSpace=THREE.SRGBColorSpace;
     const model=createSognatoreRiggedModel(THREE,sognatore,{targetHeight:1.55,artworkTexture:texture});
     if(model)registerSkyModel(model);
    },undefined,()=>{});
   };
   if(isAdventureGLBCharacter(sognatore.id)){
    loadAdventureGLBModel(sognatore.id,{targetHeight:1.55}).then(registerSkyModel).catch(loadArtwork);
   }else loadArtwork();
  }
  function addArabnitePackPickup(id,x,z){
   const group=new THREE.Group();group.position.set(x,.62,z);scene.add(group);colliders.push({x,z,r:.52});
   const foil=mat("#159c91"),foilLight=mat("#70dfcf"),seal=mat("#f5a044");
   const body=new THREE.Mesh(new THREE.BoxGeometry(.92,.96,.16),foil);group.add(body);
   const top=new THREE.Mesh(new THREE.BoxGeometry(.98,.13,.2),seal);top.position.y=.5;group.add(top);
   const band=new THREE.Mesh(new THREE.BoxGeometry(.72,.08,.19),foilLight);band.position.set(0,.25,.1);group.add(band);
   const crest=new THREE.Mesh(new THREE.OctahedronGeometry(.2),seal);crest.position.set(0,.03,.12);crest.rotation.z=Math.PI/4;group.add(crest);
   for(const side of [-1,1]){const fold=new THREE.Mesh(new THREE.BoxGeometry(.12,.82,.12),foilLight);fold.position.set(side*.42,0,.08);fold.rotation.z=side*.12;group.add(fold);}
   const halo=new THREE.Mesh(new THREE.TorusGeometry(.72,.035,6,24),seal);halo.rotation.x=Math.PI/2;halo.position.y=-.08;group.add(halo);
   const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.14),new THREE.MeshBasicMaterial({color:"#f8d58d"}));marker.position.set(x,2.1,z);marker.userData.baseY=2.1;scene.add(marker);markers.push(marker);
   interactables.push({type:"arabnite-pack",id,name:"Bustina Default",dialogue:"Hai trovato una bustina Default! Raccoglila per sbloccare un artwork nell'album dei 64 Sognatori.",pickupId:id,group,position:group.position});
  }
  function addArabniteJar(x,z,jarSlot){
   const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
   const glass=new THREE.MeshStandardMaterial({color:"#83d8c8",transparent:true,opacity:.58,roughness:.2,metalness:.1});
   const gold=mat("#f2c66d"),candy=mat(jarSlot%2?"#ff7c9d":"#8de1c5");
   const body=new THREE.Mesh(new THREE.CylinderGeometry(.32,.38,.72,12),glass);body.position.y=.42;group.add(body);
   const lid=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.12,12),gold);lid.position.y=.82;group.add(lid);
   const sweet=new THREE.Mesh(new THREE.OctahedronGeometry(.22),candy);sweet.position.set(0,.48,.04);sweet.rotation.z=.3;group.add(sweet);
   const targetLight=new THREE.PointLight("#ffd58c",.8,3);targetLight.position.set(0,1.3,0);group.add(targetLight);
   arabniteJarTargets.push({group,x,z,cycleIndex:0,jarSlot,active:true});
   colliders.push({x,z,r:.55});
  }
  function addCityLandmark(activeCity){
   const accent=mat(activeCity.accent),glow=new THREE.MeshStandardMaterial({color:activeCity.accent,emissive:activeCity.accent,emissiveIntensity:1.1,roughness:.25});
   const dark=mat("#3a302b"),base=new THREE.Mesh(new THREE.CylinderGeometry(5.8,6.4,.48,12),stone);base.position.set(0,.24,-15);base.receiveShadow=true;scene.add(base);
   const add=(geometry,material,x,y,z,rx=0,ry=0,rz=0)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;};
   const light=new THREE.PointLight(activeCity.accent,2.1,17);light.position.set(0,5,-15);scene.add(light);
   switch(activeCity.landmark){
    case "lantern-square":
     add(new THREE.CylinderGeometry(2.2,2.6,.38,24),stone,0,.2,-15);
     add(new THREE.CylinderGeometry(1.25,1.4,.28,24),accent,0,.48,-15);
     add(new THREE.CircleGeometry(1.05,24),new THREE.MeshStandardMaterial({color:"#6ec6d4",transparent:true,opacity:.88,roughness:.2}),0,.64,-15,-Math.PI/2);
     for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*5.5,z=-15+Math.sin(a)*5.5;add(new THREE.CylinderGeometry(.08,.12,2.1,8),dark,x,1.15,z);add(new THREE.SphereGeometry(.24,12,10),glow,x,2.3,z);add(new THREE.TorusGeometry(.34,.035,6,20),accent,x,2.3,z,Math.PI/2);}
     break;
    case "first-spark-forge":
     add(new THREE.CylinderGeometry(2.2,2.8,3.8,8),dark,0,2.2,-15);add(new THREE.CylinderGeometry(1.35,1.8,.65,8),accent,0,4.2,-15);add(new THREE.ConeGeometry(1.05,2.8,7),glow,0,5.75,-15);break;
    case "prime-core":
     add(new THREE.CylinderGeometry(1.6,2.4,6.8,8),dark,0,3.8,-15);add(new THREE.TorusGeometry(2.2,.16,8,32),glow,0,2.7,-15,Math.PI/2);add(new THREE.TorusGeometry(2.2,.16,8,32),glow,0,4.8,-15,Math.PI/2);add(new THREE.SphereGeometry(.85,16,12),glow,0,7.4,-15);break;
    case "great-seed":
     add(new THREE.CylinderGeometry(.55,.9,5.5,8),trunk,0,3,-15);add(new THREE.SphereGeometry(2.2,12,10),leaf2,0,6.1,-15);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;add(new THREE.SphereGeometry(.95,10,8),leaf,Math.cos(a)*1.9,5.2,-15+Math.sin(a)*1.9);}add(new THREE.SphereGeometry(.38,12,10),glow,0,6.5,-15);break;
    case "great-wind-bell":
     add(new THREE.TorusGeometry(2.7,.18,10,40),glow,0,5.5,-15,Math.PI/2);for(let i=0;i<5;i++){const a=i*Math.PI*2/5,x=Math.cos(a)*2.1,z=-15+Math.sin(a)*2.1;add(new THREE.CylinderGeometry(.12,.2,2.2,8),accent,x,3.8,z);add(new THREE.SphereGeometry(.35,10,8),glow,x,2.4,z);}break;
    case "possibility-theatre":
     add(new THREE.BoxGeometry(7,.5,3),accent,0,.7,-15);add(new THREE.TorusGeometry(2.5,.24,10,32),glow,0,3.5,-16,Math.PI/2);add(new THREE.BoxGeometry(.4,3.6,.6),dark,-2.5,2.1,-15);add(new THREE.BoxGeometry(.4,3.6,.6),dark,2.5,2.1,-15);break;
    case "dawn-obelisk":
     add(new THREE.CylinderGeometry(.65,1.5,8,6),glow,0,4.2,-15);add(new THREE.ConeGeometry(1.2,2,6),accent,0,9.1,-15);add(new THREE.TorusGeometry(2.5,.12,8,40),glow,0,4.5,-15,Math.PI/2);break;
    case "sugar-heart-tree":
     add(new THREE.CylinderGeometry(.45,.7,4.4,8),trunk,0,2.4,-15);for(let i=0;i<7;i++){const a=i*Math.PI*2/7;add(new THREE.SphereGeometry(.95,12,10),i%2?leaf:glow,Math.cos(a)*1.6,5.2+(i%3)*.35,-15+Math.sin(a)*1.6);}add(new THREE.SphereGeometry(.7,12,10),glow,0,6.2,-15);break;
    case "tide-fountain":
     add(new THREE.CylinderGeometry(3.2,3.5,.6,32),stone,0,.45,-15);add(new THREE.CylinderGeometry(2.7,2.7,.12,32),new THREE.MeshStandardMaterial({color:"#4bb6c5",transparent:true,opacity:.8}),0,.82,-15);add(new THREE.CylinderGeometry(.35,.5,3,12),accent,0,2.2,-15);add(new THREE.SphereGeometry(.65,16,12),glow,0,4,-15);break;
    case "claw-monument":
     for(let i=0;i<3;i++){const x=(i-1)*1.55;add(new THREE.ConeGeometry(.8,5.6,5),accent,x,3,-15+Math.abs(i-1)*.4,0,0,(i-1)*-.22);}add(new THREE.BoxGeometry(6,.65,2.3),dark,0,.65,-15);break;
    case "ether-gate":
     add(new THREE.TorusGeometry(2.8,.28,12,48),glow,0,3.8,-15,Math.PI/2);add(new THREE.TorusGeometry(2.1,.08,8,48),accent,0,3.8,-14.8,Math.PI/2);add(new THREE.SphereGeometry(.65,16,12),glow,0,3.8,-15);break;
    case "salt-cathedral":
     for(let i=0;i<7;i++){const x=(i-3)*.9;add(new THREE.OctahedronGeometry(1.1),glow,x,2.1+(i%3)*.35,-15+(i%2)*.7);}break;
    case "arabnite-bazaar":
     for(let i=0;i<3;i++){const x=(i-1)*3;add(new THREE.BoxGeometry(2.5,2.1,2),dark,x,1.3,-15);add(new THREE.ConeGeometry(1.8,1.4,4),accent,x,3,-15,0,Math.PI/4);const jar=add(new THREE.CylinderGeometry(.55,.7,1.35,12),glow,x,1.2,-12.9);jar.rotation.z=.05;}break;
    case "coffee-heart":
     add(new THREE.CylinderGeometry(.65,1,5,8),trunk,0,2.8,-15);add(new THREE.SphereGeometry(2.2,12,10),leaf2,0,5.8,-15);add(new THREE.SphereGeometry(.65,14,12),glow,0,6.1,-15);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;add(new THREE.SphereGeometry(.25,10,8),dark,Math.cos(a)*1.8,5.5,-15+Math.sin(a)*1.8);}break;
    default:
     add(new THREE.CylinderGeometry(1.5,2.2,4,8),accent,0,2.4,-15);add(new THREE.SphereGeometry(1.1,12,10),glow,0,5,-15);
   }
  }
  function addLegacyCitySpecial(activeCity,item,index){
   const x=THREE.MathUtils.clamp(item.x/45,-16,16),z=-15+THREE.MathUtils.clamp(item.y/45,-15,15);
   const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
   const accent=mat(activeCity.accent),warm=mat("#d8b77a"),dark=mat("#3b302b"),light=new THREE.MeshStandardMaterial({color:activeCity.accent,emissive:activeCity.accent,emissiveIntensity:.65,roughness:.3});
   const add=(geometry,material,px,py,pz,rx=0,ry=0,rz=0)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(px,py,pz);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;};
   const post=(px,py,pz,height=2.2)=>add(new THREE.CylinderGeometry(.11,.17,height,8),dark,px,py,pz);
   const orb=(px,py,pz,r=.55)=>add(new THREE.SphereGeometry(r,12,10),light,px,py,pz);
   const ring=(px,py,pz,r=1)=>add(new THREE.TorusGeometry(r,.1,8,24),accent,px,py,pz,Math.PI/2);
   const type=item.type;
   if(["fire","forge","vents"].includes(type)){add(new THREE.CylinderGeometry(.9,1.15,.45,10),dark,0,.24,0);add(new THREE.CylinderGeometry(.62,.8,.42,10),warm,0,.66,0);add(new THREE.ConeGeometry(.48,1.4,7),light,0,1.5,0);if(type==="vents")for(let i=-1;i<=1;i++)add(new THREE.ConeGeometry(.28,.8,6),accent,i*.8,.7,0);}
   else if(["bell"].includes(type)){post(0,1.5,0,3);add(new THREE.CylinderGeometry(.72,.5,.75,12),warm,0,2.7,0);add(new THREE.TorusGeometry(.68,.08,8,24),accent,0,2.35,0);add(new THREE.SphereGeometry(.14,8,8),light,0,2.05,0);}
   else if(["crystal","obelisk","prism","mirror","runes"].includes(type)){add(new THREE.OctahedronGeometry(1.05),light,0,1.5,0);add(new THREE.CylinderGeometry(.65,.9,.35,6),dark,0,.2,0);ring(0,1.5,0,1.35);if(type==="mirror")add(new THREE.BoxGeometry(1.6,2.4,.16),warm,0,1.6,0);}
   else if(["rail","gears","antenna","clock","arcaneclock"].includes(type)){add(new THREE.BoxGeometry(2.6,.25,.7),dark,0,.4,0);for(let i=0;i<3;i++){ring((i-1)*.72,1.15,0,.42);orb((i-1)*.72,1.15,.04,.12);}if(type==="antenna"){post(0,1.9,0,3.2);ring(0,2.5,0,.8);ring(0,2.5,0,1.15);}if(type==="clock"){add(new THREE.CylinderGeometry(.85,.85,.18,24),warm,0,2.2,0);ring(0,2.3,0,.72);}}
   else if(["bamboo","oak","pines","mushrooms","stargarden","anemones","candy","lanterns"].includes(type)){for(let i=0;i<5;i++){const a=i*Math.PI*2/5,px=Math.cos(a)*.8,pz=Math.sin(a)*.8;if(type==="bamboo"||type==="pines"){post(px,1.45,pz,2.7);for(let h=0;h<3;h++)add(new THREE.ConeGeometry(.55,.9,6),accent,px,2.8-h*.55,pz);}else if(type==="mushrooms"){post(px,.5,pz,.9);add(new THREE.SphereGeometry(.48,10,8),light,px,1.05,pz);}else if(type==="lanterns"){post(px,1.3,pz,2.4);orb(px,2.5,pz,.25);}else{orb(px,1.1+(i%2)*.35,pz,.42);}}}
   else if(["stream","waterfall","fountain","shell","lighthouse","saltpans"].includes(type)){add(new THREE.CylinderGeometry(1.3,1.45,.35,20),dark,0,.18,0);add(new THREE.CylinderGeometry(1.05,1.05,.08,20),new THREE.MeshStandardMaterial({color:"#55b9c9",transparent:true,opacity:.8,roughness:.2}),0,.4,0);if(type==="lighthouse"){add(new THREE.CylinderGeometry(.38,.62,3.5,10),warm,0,2,0);orb(0,4,0,.42);}else if(type==="shell"){add(new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI/2),light,0,1,0);}else{post(0,1.7,0,2.7);orb(0,3.2,0,.42);}}
   else if(type==="totem"){for(let i=0;i<4;i++){add(new THREE.CylinderGeometry(.42,.52,.62,8),i%2?accent:warm,0,.4+i*.58,0);orb(0,.52+i*.58,.42,.09);}add(new THREE.ConeGeometry(.65,.8,5),light,0,2.7,0);}
   else if(type==="floatingbooks"){for(let i=0;i<4;i++){const book=add(new THREE.BoxGeometry(1.05,.16,.72),i%2?accent:warm,Math.cos(i*Math.PI/2)*.9,1.3+(i%2)*.55,Math.sin(i*Math.PI/2)*.9,.15,i*Math.PI/2,-.18);add(new THREE.BoxGeometry(.78,.035,.68),light,book.position.x,book.position.y+.1,book.position.z,.15,i*Math.PI/2,-.18);}}
   else if(type==="geyser"){add(new THREE.CylinderGeometry(1.1,1.3,.28,18),dark,0,.15,0);add(new THREE.CylinderGeometry(.35,.5,1.2,10),accent,0,.85,0);add(new THREE.ConeGeometry(.55,2.1,8),light,0,2.45,0);for(let i=0;i<5;i++)orb(Math.cos(i*1.25)*.7,1.3+i*.25,Math.sin(i*1.25)*.7,.16);}
   else if(type==="stall"){
    // A real walk-up market stall: counter, striped canopy, support posts and merchandise.
    add(new THREE.BoxGeometry(3.1,.28,1.75),dark,0,.28,0);
    add(new THREE.BoxGeometry(3.25,.18,1.9),warm,0,1.95,0);
    for(let side of [-1,1])post(side*1.42,1.2,-.68,2.25);
    add(new THREE.BoxGeometry(3.2,.18,.22),accent,0,2.72,-.72);
    for(let stripe=0;stripe<6;stripe++)add(new THREE.BoxGeometry(.5,.2,1.05),stripe%2?warm:light,-1.25+stripe*.5,2.7,-.05);
    for(let stock=0;stock<3;stock++){const item=add(new THREE.BoxGeometry(.42,.42,.42),stock%2?accent:warm,(stock-1)*.72,.72,.28);item.rotation.y=stock*.18;orb((stock-1)*.72,1.05,.28,.13);}
    add(new THREE.BoxGeometry(2.75,.12,.12),warm,0,.82,.92);
   }
   else if(["sail","windmill","carriage","masks","cookie","lollipop","dunes","logbridge"].includes(type)){add(new THREE.BoxGeometry(2.8,.35,1.5),dark,0,.25,0);if(type==="sail"||type==="windmill"){post(0,2,0,3.5);for(let i=0;i<4;i++){const blade=add(new THREE.BoxGeometry(.22,1.9,.12),light,0,3,0,0,0,i*Math.PI/2);blade.position.y=3;}}else if(type==="carriage"){for(const px of [-.9,.9])add(new THREE.TorusGeometry(.38,.1,8,20),warm,px,.45,.5,Math.PI/2);}else{for(let i=0;i<3;i++)orb((i-1)*.65,1.2+(i%2)*.35,0,.38);}}
   else {add(new THREE.BoxGeometry(2,.8,1.4),dark,0,.45,0);orb(0,1.5,0,.5);}
   const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.17),new THREE.MeshBasicMaterial({color:"#fff0b5"}));marker.position.set(x,2.8,z);marker.userData.baseY=2.8;scene.add(marker);markers.push(marker);
   interactables.push({type:"city-special",id:item.id,name:item.name,dialogue:item.dialogue,cityId:activeCity.id,city:activeCity.city,position:new THREE.Vector3(x,0,z)});
   colliders.push({x,z,r:1.35});
  }
  function addResidentResourceNode(activeCity,node){
   const group=new THREE.Group();group.position.set(node.position.x,0,node.position.z);
   const base=new THREE.Mesh(new THREE.CylinderGeometry(.72,.88,.2,12),mat("#3a4038"));base.position.y=.12;group.add(base);
   const crystalMaterial=new THREE.MeshStandardMaterial({color:activeCity.accent,emissive:activeCity.accent,emissiveIntensity:.42,roughness:.32,metalness:.18});
   for(let i=0;i<3;i++){const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.38+(i%2)*.12),crystalMaterial);crystal.position.set((i-1)*.34,.62+(i%2)*.16,(i%2?-.12:.12));crystal.scale.y=1.35;crystal.castShadow=true;group.add(crystal);}
   scene.add(group);
   const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.17),new THREE.MeshBasicMaterial({color:"#a8e7a7"}));
   marker.position.set(node.position.x,1.9,node.position.z);marker.userData.baseY=1.9;
   const visible=!collectedResourceNodeIdsRef.current.has(node.id);group.visible=visible;marker.visible=visible;scene.add(marker);markers.push(marker);
   resourceNodeGroupsRef.current.set(node.id,{group,marker});colliders.push({x:node.position.x,z:node.position.z,r:.92});
   interactables.push({type:"resident-resource",id:node.id,nodeId:node.id,name:node.name,dialogue:"Raccogli "+node.material+" per l'missione del Sognatore.",material:node.material,cityId:activeCity.id,city:activeCity.city,faction:activeCity.faction,position:group.position,group,marker});
  }
  // District signature props: four readable biome landmarks frame the civic plaza
  // without occupying the central road, resident interaction rings, houses or dungeon lane.
  function addCityDistrictSignature(activeCity){
   const biome=activeCity.biome||"prairie";
   const accent=mat(activeCity.accent),warm=mat("#e9c477"),dark=mat("#4a4038");
   const stations=[[-11.2,-8],[11.2,-8],[-11.2,-22],[11.2,-22]];
   stations.forEach(([x,z],index)=>{
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.48,.62,.22,10),stone);
    base.position.set(x,.12,z);scene.add(base);
    if(biome==="cloud"){
     const mast=new THREE.Mesh(new THREE.CylinderGeometry(.07,.12,3.3,8),warm);mast.position.set(x,1.8,z);scene.add(mast);
     const vane=new THREE.Mesh(new THREE.BoxGeometry(1.35,.1,.18),accent);vane.position.set(x,3.35,z);vane.rotation.y=index*Math.PI/2;scene.add(vane);
     const fin=new THREE.Mesh(new THREE.ConeGeometry(.22,.62,5),warm);fin.position.set(x+.78,3.35,z);fin.rotation.z=-Math.PI/2;scene.add(fin);
    }else if(biome==="lava"){
     const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.62,.42,.42,8),dark);bowl.position.set(x,.42,z);scene.add(bowl);
     const flame=new THREE.Mesh(new THREE.ConeGeometry(.36,1.25,7),new THREE.MeshStandardMaterial({color:"#f28b45",emissive:"#d34a20",emissiveIntensity:.8}));flame.position.set(x,1.18,z);scene.add(flame);
     const glowLight=new THREE.PointLight("#ff9a50",.55,4);glowLight.position.set(x,1.25,z);scene.add(glowLight);
    }else if(biome==="circuit"){
     const coil=new THREE.Mesh(new THREE.TorusGeometry(.58,.1,8,24),accent);coil.position.set(x,1.15,z);scene.add(coil);
     const core=new THREE.Mesh(new THREE.OctahedronGeometry(.42),warm);core.position.set(x,1.15,z);scene.add(core);
     const prong=new THREE.Mesh(new THREE.BoxGeometry(.14,1.35,.14),dark);prong.position.set(x,1.65,z);scene.add(prong);
    }else if(biome==="forest"){
     const trunkMesh=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,2.1,7),dark);trunkMesh.position.set(x,1.15,z);scene.add(trunkMesh);
     for(let side of [-1,1]){const branch=new THREE.Mesh(new THREE.TorusGeometry(.48,.09,6,16),accent);branch.position.set(x+side*.36,2.1,z);branch.rotation.y=side*.45;scene.add(branch);}
    }else if(biome==="ocean"){
     const buoy=new THREE.Mesh(new THREE.CylinderGeometry(.32,.52,1.15,10),accent);buoy.position.set(x,.8,z);scene.add(buoy);
     const cap=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),warm);cap.position.set(x,1.48,z);scene.add(cap);
     const ring=new THREE.Mesh(new THREE.TorusGeometry(.52,.06,6,20),warm);ring.rotation.x=Math.PI/2;ring.position.set(x,.48,z);scene.add(ring);
    }else if(biome==="desert"){
     const pole=new THREE.Mesh(new THREE.CylinderGeometry(.1,.18,2.6,8),dark);pole.position.set(x,1.45,z);scene.add(pole);
     const canopy=new THREE.Mesh(new THREE.ConeGeometry(1.05,.72,4),accent);canopy.position.set(x,2.9,z);canopy.rotation.y=Math.PI/4;scene.add(canopy);
     const tassel=new THREE.Mesh(new THREE.SphereGeometry(.16,8,8),warm);tassel.position.set(x,2.42,z);scene.add(tassel);
    }else if(biome==="candy"){
     const arch=new THREE.Mesh(new THREE.TorusGeometry(.7,.16,8,24,Math.PI),accent);arch.position.set(x,1.25,z);scene.add(arch);
     const candy=new THREE.Mesh(new THREE.SphereGeometry(.25,10,10),warm);candy.position.set(x,2.05,z);scene.add(candy);
     const stripe=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.8,8),dark);stripe.position.set(x,.65,z);scene.add(stripe);
    }else if(biome==="mountain"){
     for(let k=0;k<3;k++){const cairn=new THREE.Mesh(new THREE.DodecahedronGeometry(.42-k*.07,0),k===1?accent:stone);cairn.position.set(x,.45+k*.58,z);cairn.rotation.y=k*.7;scene.add(cairn);}
    }else if(biome==="crystal"){
     const spire=new THREE.Mesh(new THREE.OctahedronGeometry(.68),accent);spire.position.set(x,1.15,z);spire.scale.y=2.1;scene.add(spire);
     const halo=new THREE.Mesh(new THREE.TorusGeometry(.72,.055,8,28),warm);halo.position.set(x,1.2,z);scene.add(halo);
    }else if(biome==="arcane"){
     const rune=new THREE.Mesh(new THREE.TorusGeometry(.62,.07,8,28),accent);rune.position.set(x,1.45,z);scene.add(rune);
     const glyph=new THREE.Mesh(new THREE.OctahedronGeometry(.34),warm);glyph.position.set(x,1.45,z);scene.add(glyph);
     const orbit=new THREE.Mesh(new THREE.TorusGeometry(.9,.035,6,28),warm);orbit.position.set(x,1.45,z);orbit.rotation.x=Math.PI/2;scene.add(orbit);
    }else if(biome==="sun"){
     const obelisk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.42,2.8,4),accent);obelisk.position.set(x,1.55,z);scene.add(obelisk);
     const crown=new THREE.Mesh(new THREE.ConeGeometry(.34,.65,4),warm);crown.position.set(x,3.25,z);scene.add(crown);
    }else if(biome==="coffee"){
     const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.58,1.2,10),dark);barrel.position.set(x,.72,z);scene.add(barrel);
     for(let y of [.35,1.08]){const hoop=new THREE.Mesh(new THREE.TorusGeometry(.5,.055,6,20),warm);hoop.position.set(x,y,z);scene.add(hoop);}
     const sign=new THREE.Mesh(new THREE.BoxGeometry(.62,.36,.08),accent);sign.position.set(x,1.58,z+.48);scene.add(sign);
    }else{
     const post=new THREE.Mesh(new THREE.CylinderGeometry(.14,.28,2.4,8),accent);post.position.set(x,1.35,z);scene.add(post);
     const lantern=new THREE.Mesh(new THREE.OctahedronGeometry(.32),warm);lantern.position.set(x,2.75,z);scene.add(lantern);
    }
   });
  }
  function buildCityWorld(activeCity){
   const guideCharacter=ROSTER.find(character=>character.nome===activeCity.leader);
   districtGuideRosterId=guideCharacter?.id||null;
   const dark=mat("#3a302b"),glow=new THREE.MeshStandardMaterial({color:activeCity.accent,emissive:activeCity.accent,emissiveIntensity:1.1,roughness:.25});
   const plaza=new THREE.Mesh(new THREE.CylinderGeometry(13,14,.32,48),stone);plaza.position.set(0,.12,-15);plaza.receiveShadow=true;scene.add(plaza);
   const paving= new THREE.Mesh(new THREE.CircleGeometry(10.8,48),pathMat);paving.rotation.x=-Math.PI/2;paving.position.set(0,.3,-15);scene.add(paving);
   // I percorsi piatti sono stati rimossi: la navigazione resta sul terreno 3D.
   const houseSpots=getAdventureCityHouseLayout(activeCity.biome).map(([x,z])=>[x*1.35,z*1.35]);

   const frontierPlaza=new THREE.Mesh(new THREE.CircleGeometry(9.2,40),new THREE.MeshStandardMaterial({color:activeCity.path||"#c7a779",roughness:.88}));
   frontierPlaza.rotation.x=-Math.PI/2;frontierPlaza.position.set(0,.065,-58);frontierPlaza.receiveShadow=true;scene.add(frontierPlaza);

   const streetStone=mat(activeCity.biome==="lava"?"#594047":activeCity.biome==="ocean"?"#b6d2cf":"#d9c6a4");
   const wood=mat("#765238"),lampGlow=new THREE.MeshStandardMaterial({color:activeCity.accent,emissive:activeCity.accent,emissiveIntensity:.9,roughness:.24});
   const addStreetLamp=(x,z)=>{
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.15,2.45,8),wood);post.position.set(x,1.25,z);post.castShadow=true;scene.add(post);colliders.push({x,z,r:.38});
    const collar=new THREE.Mesh(new THREE.CylinderGeometry(.22,.25,.16,8),streetStone);collar.position.set(x,2.35,z);scene.add(collar);
    const lantern=new THREE.Mesh(activeCity.biome==="circuit"?new THREE.OctahedronGeometry(.28):new THREE.SphereGeometry(.24,12,10),lampGlow);lantern.position.set(x,2.68,z);lantern.castShadow=true;scene.add(lantern);
    const hood=new THREE.Mesh(activeCity.biome==="ocean"?new THREE.ConeGeometry(.38,.28,8):new THREE.BoxGeometry(.52,.12,.52),streetStone);hood.position.set(x,2.98,z);scene.add(hood);
    const light=new THREE.PointLight(activeCity.accent,.38,5.5);light.position.set(x,2.65,z);scene.add(light);
     const flameMaterial=new THREE.MeshStandardMaterial({color:"#ffb34f",emissive:"#ff762e",emissiveIntensity:2.2,transparent:true,opacity:.94,roughness:.28});
     const flame=new THREE.Mesh(new THREE.ConeGeometry(.13,.38,7),flameMaterial);flame.position.set(x,2.48,z);flame.visible=false;scene.add(flame);
     torchTargets.push({x,z,light,flames:[flame],lit:false,baseIntensity:.38,maxIntensity:1.9});
   };
   for(let i=0;i<8;i++){const angle=Math.PI*2*i/8;addStreetLamp(Math.cos(angle)*10.7,-15+Math.sin(angle)*10.7);}
   const addBench=(x,z,rotation=0)=>{
    const bench=new THREE.Group();
    const seat=new THREE.Mesh(new THREE.BoxGeometry(1.65,.14,.48),wood);seat.position.y=.62;bench.add(seat);
    const back=new THREE.Mesh(new THREE.BoxGeometry(1.65,.62,.12),streetStone);back.position.set(0,.94,-.19);bench.add(back);
    for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.13,.62,.4),streetStone);leg.position.set(side*.62,.31,0);bench.add(leg);}
    bench.position.set(x,0,z);bench.rotation.y=rotation;bench.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true;}});scene.add(bench);
    colliders.push({x,z,r:.95});
    const benchIndex=interactables.filter(item=>item.type==="bench").length;
    interactables.push({type:"bench",id:activeCity.id+"-bench-"+benchIndex,name:"Panchina",dialogue:"Ti siedi qualche istante. Il distretto si fa silenzioso e puoi riprendere il viaggio con calma.",position:bench.position,cityId:activeCity.id,city:activeCity.city,faction:activeCity.faction});
   };
   ADVENTURE_CITY_BENCH_SPOTS.forEach(([x,z],index)=>addBench(x*1.35,z*1.35,index%2?-.35:.35));
   const addPlanter=(x,z)=>{
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.68,.78,.34,10),streetStone);base.position.set(x,.17,z);scene.add(base);
    const plantMaterial=activeCity.biome==="lava"?lampGlow:mat(activeCity.biome==="candy"?"#f1a4c7":activeCity.biome==="ocean"?"#65bcae":"#75a95d");
    for(let j=0;j<3;j++){const stem=new THREE.Mesh(new THREE.CylinderGeometry(.035,.07,.55+j*.12,6),wood);stem.position.set(x+(j-1)*.27,.55,z);scene.add(stem);const bloom=new THREE.Mesh(new THREE.SphereGeometry(.2,8,7),j%2?lampGlow:plantMaterial);bloom.position.set(x+(j-1)*.27,.88+j*.1,z);scene.add(bloom);}
   };
   ADVENTURE_CITY_PLANTER_SPOTS.forEach(([x,z])=>addPlanter(x*1.35,z*1.35));
   const wallMat=mat(activeCity.biome==="lava"?"#594047":activeCity.biome==="ocean"?"#b6d2cf":"#d9c6a4");
   const residents=(activeCity.npcs||[]).filter((resident)=>{
    if(activeCity.id!=="arabnite")return true;
    return !isExcludedArabniteSognatore(resident);
   });
   houseSpots.forEach(([x,z],i)=>{
    building(x,z);
    const trim=new THREE.Mesh(new THREE.BoxGeometry(4.5,.16,4.5),wallMat);trim.position.set(x,3.15,z);scene.add(trim);
    const resident=residents[i]||{id:activeCity.id+"-house-"+i,name:["Elda","Timo","Nora","Berto","Lumi","Riko"][i],dialogue:"Questa casa custodisce una storia di "+activeCity.city+"."};
    const doorApproach=getAdventureHouseDoorApproach(x,z);
    const house={id:activeCity.id+"-house-"+i,city:{id:activeCity.id,city:activeCity.city,faction:activeCity.faction},number:i+1,resident:resident.sognatoreName||resident.name,dialogue:resident.dialogue,x,y:z};
    interactables.push({type:"house",id:house.id,name:"Casa di "+(resident.sognatoreName||resident.name),dialogue:"Ingresso libero: interagisci davanti alla porta per entrare e visitare la casa di "+(resident.sognatoreName||resident.name)+".",house,position:new THREE.Vector3(doorApproach.x,0,doorApproach.z)});
   });
   addCityLandmark(activeCity);
   addCityDistrictSignature(activeCity);
   if(["amargenta","marino"].includes(activeCity.id)){const pond=new THREE.Mesh(new THREE.CircleGeometry(3.8,32),new THREE.MeshStandardMaterial({color:"#4bb6c5",transparent:true,opacity:.82,roughness:.2,metalness:.12}));pond.rotation.x=-Math.PI/2;pond.position.set(14,.08,-15);scene.add(pond);fishingSpots.push({x:14,z:-15,r:5.2});}
   if(activeCity.id==="arabnite"){
    // Grande pista di pattinaggio nel settore nord del distretto.
    const rink=new THREE.Group();rink.position.set(-17,0,-43);scene.add(rink);
    const iceMat=new THREE.MeshStandardMaterial({color:"#b9e8f1",roughness:.16,metalness:.12,emissive:"#6baab9",emissiveIntensity:.08});
    const ice=new THREE.Mesh(new THREE.PlaneGeometry(29,36),iceMat);ice.rotation.x=-Math.PI/2;ice.position.y=.075;rink.add(ice);
    const base=new THREE.Mesh(new THREE.BoxGeometry(30.2,.42,37.2),mat("#d8c6a5"));base.position.y=-.18;rink.add(base);
    const railMat=mat("#f7f0dc"),railAccent=mat("#e5a65f"),lineMat=new THREE.MeshBasicMaterial({color:"#f7ffff",transparent:true,opacity:.82});
    for(const side of [-1,1]){
     const rail=new THREE.Mesh(new THREE.BoxGeometry(.34,1.05,36.8),railMat);rail.position.set(side*14.55,.55,0);rink.add(rail);
     const stripe=new THREE.Mesh(new THREE.BoxGeometry(.38,.16,36.8),railAccent);stripe.position.set(side*14.55,.92,0);rink.add(stripe);
     for(let post=0;post<10;post++){const p=new THREE.Mesh(new THREE.BoxGeometry(.48,1.25,.22),railAccent);p.position.set(side*14.55,.62,-17+post*3.75);rink.add(p);}
    }
    for(const side of [-1,1]){
     for(const half of [-1,1]){
      const rail=new THREE.Mesh(new THREE.BoxGeometry(13.7,1.05,.34),railMat);rail.position.set(half*7.65,.55,side*18.15);rink.add(rail);
      const stripe=new THREE.Mesh(new THREE.BoxGeometry(13.7,.16,.38),railAccent);stripe.position.set(half*7.65,.92,side*18.15);rink.add(stripe);
     }
    }
    const rinkLine=(w,h,x,z)=>{const line=new THREE.Mesh(new THREE.PlaneGeometry(w,h),lineMat);line.rotation.x=-Math.PI/2;line.position.set(x,.09,z);rink.add(line);};
    rinkLine(.16,34,0,0);rinkLine(27,.16,0,0);rinkLine(27,.12,0,-10);rinkLine(27,.12,0,10);
    for(const side of [-1,1]){const circle=new THREE.Mesh(new THREE.TorusGeometry(3.2,.075,8,48),lineMat);circle.rotation.x=Math.PI/2;circle.position.set(side*7,.1,0);rink.add(circle);}
    const centerCircle=new THREE.Mesh(new THREE.TorusGeometry(2.4,.09,8,48),lineMat);centerCircle.rotation.x=Math.PI/2;centerCircle.position.y=.1;rink.add(centerCircle);
    // Tribune, panche e fari attorno alla pista.
    for(const side of [-1,1]){
     const stand=new THREE.Mesh(new THREE.BoxGeometry(5.2,.55,13),mat("#b98252"));stand.position.set(side*18.2,.28,-1);scene.add(stand);
     for(let row=0;row<3;row++){const bench=new THREE.Mesh(new THREE.BoxGeometry(4.7,.22,1.05),row%2?railAccent:railMat);bench.position.set(side*18.2,.72+row*.36,-5+row*2.2);scene.add(bench);}
     const lamp=new THREE.Group();lamp.position.set(side*17.8,0,-23);scene.add(lamp);
     const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,6,8),mat("#80563b"));pole.position.y=3;lamp.add(pole);
     const glow=new THREE.PointLight("#d9f7ff",1.3,16);glow.position.y=6.1;lamp.add(glow);
     const bulb=new THREE.Mesh(new THREE.SphereGeometry(.38,12,10),new THREE.MeshBasicMaterial({color:"#fff5d5"}));bulb.position.y=6.1;lamp.add(bulb);
    }
    // Collisioni dei bordi, con varchi di ingresso sui lati corti.
    colliders.push({type:"rect",x:-31.55,z:-43,hw:.4,hd:18},{type:"rect",x:-2.45,z:-43,hw:.4,hd:18},
     {type:"rect",x:-24.65,z:-61.15,hw:6.85,hd:.4},{type:"rect",x:-9.35,z:-61.15,hw:6.85,hd:.4},
     {type:"rect",x:-24.65,z:-24.85,hw:6.85,hd:.4},{type:"rect",x:-9.35,z:-24.85,hw:6.85,hd:.4});
    addNpc("rullino","Rullino · Pattinatore di Arabnite",-22,-43,"#63c5d8","#f4d56e","Benvenuto sulla pista! Qui il ghiaccio è perfetto per provare curve, salti e pattinate veloci.","npc",{cityId:"arabnite",city:"Arabnite",faction:"Arabnite"});
    addNpc("cervio","Cervio · Campione della Pista",-12,-43,"#b77a56","#e6d3a5","La pista è grande abbastanza per allenarsi. Segui le linee sul ghiaccio e prova uno scatto lungo il rettilineo.","npc",{cityId:"arabnite",city:"Arabnite",faction:"Arabnite"});
   }
   const legacySpecials=activeCity.specials||ADVENTURE_CITY_SPECIALS[activeCity.id]||[];
   legacySpecials.forEach((item,index)=>addLegacyCitySpecial(activeCity,item,index));
   addTorsoGraffiti(activeCity);
   residents.slice(0,6).forEach((resident,index)=>{
    const angle=index*Math.PI/3-Math.PI/2,radius=index%2?15.5:12.5;
    const questGiver=index===(activeCity.id==="lumequieto"?2:0)&&getResidentQuestResourceNodes(activeCity.id,activeCity.faction).length>0;
    const npcX=questGiver?-15:Math.cos(angle)*radius*1.55,npcZ=questGiver?-30:-15+Math.sin(angle)*radius*1.55;
    const sognatoreName=addNpc(resident.id,resident.name,npcX,npcZ,activeCity.accent,index%2?"#654b78":"#80583d",resident.dialogue,questGiver?"resident-quest":"npc",{cityId:activeCity.id,city:activeCity.city,faction:activeCity.faction});
    const houseEntry=interactables.find(item=>item.type==="house"&&item.house?.id===activeCity.id+"-house-"+index);
    if(houseEntry){
     houseEntry.name="Casa di "+sognatoreName;
     houseEntry.house.resident=sognatoreName;
     houseEntry.dialogue="Ingresso libero: interagisci davanti alla porta per entrare e visitare la casa di "+sognatoreName+".";
    }
   });
   getResidentQuestResourceNodes(activeCity.id,activeCity.faction).forEach(node=>addResidentResourceNode(activeCity,node));
   if(activeCity.leader&&activeCity.id!=="lumequieto"){addNpc("guide-"+activeCity.id,activeCity.leader,0,-40,activeCity.accent,"#8b5540","Benvenuto a "+activeCity.city+". Sono "+activeCity.leader+" e posso aiutarti a conoscere questo distretto.","npc",{cityId:activeCity.id,city:activeCity.city,faction:activeCity.faction,traveler:activeCity.leader,isDistrictGuide:true});}
   const portalTargets=ADVENTURE_WORLD_CITY_OPTIONS.map(district=>district.id).filter(id=>id!==activeCity.id);
   if(cityMode&&portalTargets.length){
    const spacing=3.9;
    const startX=-((portalTargets.length-1)*spacing)/2;
    portalTargets.forEach((targetCityId,portalIndex)=>{
     const targetDistrict=ADVENTURE_WORLD_CITY_OPTIONS.find(district=>district.id===targetCityId);
     if(!targetDistrict)return;
     const portalX=startX+portalIndex*spacing;
     const portal=new THREE.Group();
     // Palette ufficiale Affinità; Arabnite e Amargenta hanno identità dedicate.
     const portalColor = targetDistrict.id === "arabnite"
      ? "#F28C28"
      : targetDistrict.id === "amargenta"
       ? "#6F4E37"
       : (FACTION_COLORS[targetDistrict.faction] || targetDistrict.accent);
     const portalStone=new THREE.MeshStandardMaterial({color:portalColor,roughness:.48,metalness:.22});
     const portalGlow=new THREE.MeshStandardMaterial({color:portalColor,emissive:portalColor,emissiveIntensity:1.35,roughness:.24,transparent:true,opacity:.9});
     for(const side of [-1,1]){
      const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.16,.25,2.7,8),portalStone);
      pillar.position.set(portalX+side*.95,1.35,-70);pillar.castShadow=true;portal.add(pillar);
     }
     const arch=new THREE.Mesh(new THREE.TorusGeometry(.95,.13,10,32,Math.PI),portalStone);
     arch.position.set(portalX,2.65,-70);portal.add(arch);
     const gateway=new THREE.Mesh(new THREE.CircleGeometry(.82,32),portalGlow);
     gateway.position.set(portalX,1.45,-70);portal.add(gateway);
     // Medaglione identificativo: stemma della fazione sopra ogni portale.
     // I simboli sono disegnati in vettoriale su canvas per restare nitidi e leggibili.
     const emblemCanvas=document.createElement("canvas");
     emblemCanvas.width=128;emblemCanvas.height=128;
     const emblemCtx=emblemCanvas.getContext("2d");
     if(emblemCtx){
      emblemCtx.clearRect(0,0,128,128);
      emblemCtx.fillStyle="#17202a";emblemCtx.beginPath();emblemCtx.arc(64,64,61,0,Math.PI*2);emblemCtx.fill();
      emblemCtx.strokeStyle=portalColor;emblemCtx.lineWidth=7;emblemCtx.stroke();
      emblemCtx.strokeStyle="#fff4df";emblemCtx.fillStyle="#fff4df";emblemCtx.lineWidth=7;emblemCtx.lineCap="round";emblemCtx.lineJoin="round";
      const factionSymbol=targetDistrict.id==="arabnite"?"arabnite":targetDistrict.id==="amargenta"?"amargenta":targetDistrict.faction.toLowerCase();
      const line=(points)=>{emblemCtx.beginPath();points.forEach(([x,y],i)=>i?emblemCtx.lineTo(x,y):emblemCtx.moveTo(x,y));emblemCtx.stroke();};
      if(factionSymbol==="demone"){
       emblemCtx.beginPath();emblemCtx.moveTo(64,99);emblemCtx.bezierCurveTo(22,74,55,57,51,28);emblemCtx.bezierCurveTo(86,48,73,62,91,70);emblemCtx.bezierCurveTo(99,84,82,99,64,99);emblemCtx.stroke();
      }else if(factionSymbol==="robot"){
       emblemCtx.beginPath();for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%3===0?39:31,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;i?emblemCtx.lineTo(x,y):emblemCtx.moveTo(x,y);}emblemCtx.closePath();emblemCtx.stroke();emblemCtx.beginPath();emblemCtx.arc(64,64,12,0,Math.PI*2);emblemCtx.stroke();
      }else if(factionSymbol==="natura"){
       emblemCtx.beginPath();emblemCtx.moveTo(34,91);emblemCtx.quadraticCurveTo(34,35,94,29);emblemCtx.quadraticCurveTo(94,83,34,91);emblemCtx.stroke();line([[35,90],[83,43]]);line([[55,70],[51,48]]);line([[68,57],[88,60]]);
      }else if(factionSymbol==="nuvola"){
       emblemCtx.beginPath();emblemCtx.moveTo(31,81);emblemCtx.bezierCurveTo(16,80,20,58,39,57);emblemCtx.bezierCurveTo(42,34,72,29,82,51);emblemCtx.bezierCurveTo(104,45,115,75,94,82);emblemCtx.closePath();emblemCtx.stroke();
      }else if(factionSymbol==="umano"){
       emblemCtx.beginPath();emblemCtx.arc(64,39,14,0,Math.PI*2);emblemCtx.stroke();line([[64,55],[64,91]]);line([[64,65],[39,82]]);line([[64,65],[89,82]]);line([[64,91],[45,108]]);line([[64,91],[83,108]]);
      }else if(factionSymbol==="luce"){
       emblemCtx.beginPath();emblemCtx.arc(64,64,20,0,Math.PI*2);emblemCtx.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;line([[64+Math.cos(a)*31,64+Math.sin(a)*31],[64+Math.cos(a)*47,64+Math.sin(a)*47]]);}
      }else if(factionSymbol==="dolce"){
       emblemCtx.beginPath();emblemCtx.moveTo(64,99);emblemCtx.bezierCurveTo(51,85,27,69,34,49);emblemCtx.bezierCurveTo(41,29,59,34,64,47);emblemCtx.bezierCurveTo(75,26,99,34,97,55);emblemCtx.bezierCurveTo(96,72,77,88,64,99);emblemCtx.stroke();
      }else if(factionSymbol==="marino"){
       for(let row=0;row<3;row++){const y=45+row*20;emblemCtx.beginPath();emblemCtx.moveTo(27,y);emblemCtx.bezierCurveTo(43,y-17,56,y+17,72,y);emblemCtx.bezierCurveTo(87,y-17,98,y+10,103,y);emblemCtx.stroke();}
      }else if(factionSymbol==="orso"){
       for(let claw=0;claw<3;claw++){const x=43+claw*21;emblemCtx.beginPath();emblemCtx.moveTo(x,96);emblemCtx.quadraticCurveTo(x-9,65,x+3,34);emblemCtx.stroke();}
      }else if(factionSymbol==="mago"){
       line([[64,25],[73,52],[101,52],[78,69],[87,98],[64,81],[41,98],[50,69],[27,52],[55,52],[64,25]]);
      }else if(factionSymbol==="salato"){
       line([[64,24],[96,64],[64,104],[32,64],[64,24]]);line([[64,24],[64,104]]);line([[32,64],[96,64]]);
      }else if(factionSymbol==="amargenta"){
       emblemCtx.beginPath();emblemCtx.ellipse(64,64,23,37,-.55,0,Math.PI*2);emblemCtx.stroke();line([[47,88],[80,40]]);
      }else if(factionSymbol==="arabnite"){
       // Arabnite: bustina sigillata.
       emblemCtx.strokeRect(39,29,50,70);line([[39,43],[89,43]]);line([[53,35],[75,35]]);line([[64,56],[64,82]]);
      }
      const emblemTexture=new THREE.CanvasTexture(emblemCanvas);emblemTexture.colorSpace=THREE.SRGBColorSpace;
      const emblemBadge=new THREE.Mesh(new THREE.PlaneGeometry(.78,.78),new THREE.MeshBasicMaterial({map:emblemTexture,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
      emblemBadge.position.set(portalX,3.92,-69.72);portal.add(emblemBadge);
      const emblemRing=new THREE.Mesh(new THREE.TorusGeometry(.43,.055,8,32),new THREE.MeshStandardMaterial({color:portalColor,emissive:portalColor,emissiveIntensity:.55,roughness:.3}));
      emblemRing.position.set(portalX,3.92,-69.74);portal.add(emblemRing);
     }
     // Arabnite: bustine da collezione incastonate nell'arco.
     if(targetDistrict.id==="arabnite"){
      const packMaterial=new THREE.MeshStandardMaterial({color:"#F5B942",roughness:.42,metalness:.12});
      const packSeal=new THREE.MeshStandardMaterial({color:"#8E3F24",roughness:.5});
      [[-.78,2.05],[.78,2.05],[0,2.92]].forEach(([dx,py],index)=>{
       const pack=new THREE.Group();
       const body=new THREE.Mesh(new THREE.BoxGeometry(.2,.3,.075),packMaterial);
       const seal=new THREE.Mesh(new THREE.BoxGeometry(.21,.045,.082),packSeal);
       seal.position.y=.105;pack.add(body,seal);
       pack.position.set(portalX+dx,py,-69.88);
       pack.rotation.z=(index-1)*-.18;portal.add(pack);
      });
     }
     // Amargenta: chicchi di caffè incastonati lungo l'arco.
     if(targetDistrict.id==="amargenta"){
      const beanMaterial=new THREE.MeshStandardMaterial({color:"#3B2417",roughness:.78});
      const seamMaterial=new THREE.MeshStandardMaterial({color:"#B88755",roughness:.65});
      [[-.82,1.9],[-.76,2.35],[-.48,2.78],[.48,2.78],[.76,2.35],[.82,1.9]].forEach(([dx,py],index)=>{
       const bean=new THREE.Group();
       const body=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),beanMaterial);
       body.scale.set(.72,1.35,.48);bean.add(body);
       const seam=new THREE.Mesh(new THREE.TorusGeometry(.012,.012,5,12),seamMaterial);
       seam.rotation.x=Math.PI/2;seam.scale.set(.45,1.1,1);bean.add(seam);
       bean.position.set(portalX+dx,py,-69.86);
       bean.rotation.z=(index%2?-.45:.45);portal.add(bean);
      });
     }
     const light=new THREE.PointLight(portalColor,2.1,9);
     light.position.set(portalX,1.7,-70);portal.add(light);scene.add(portal);
     interactables.push({
      type:"district-portal",id:"district-portal-"+activeCity.id+"-"+targetCityId,
      name:"Portale · "+targetDistrict.city,
      cityId:activeCity.id,targetCityId,position:new THREE.Vector3(portalX,0,-70)
     });
    });
   }
   const cityDungeonBoss=getAdventureCityDungeonBoss(activeCity.id);
   if(cityDungeonBoss){
    const arenaFloor=new THREE.Mesh(new THREE.CircleGeometry(7.2,48),new THREE.MeshStandardMaterial({color:cityDungeonBoss.color,roughness:.72,transparent:true,opacity:.22,emissive:cityDungeonBoss.color,emissiveIntensity:.08}));arenaFloor.rotation.x=-Math.PI/2;arenaFloor.position.set(18,.055,-43);scene.add(arenaFloor);
    const arenaRing=new THREE.Mesh(new THREE.TorusGeometry(6.85,.13,10,48),new THREE.MeshStandardMaterial({color:cityDungeonBoss.color,emissive:cityDungeonBoss.color,emissiveIntensity:.42,metalness:.28,roughness:.34}));arenaRing.rotation.x=Math.PI/2;arenaRing.position.set(18,.18,-43);scene.add(arenaRing);
    for(let pillarIndex=0;pillarIndex<4;pillarIndex++){const angle=pillarIndex*Math.PI/2+Math.PI/4,px=18+Math.cos(angle)*6.1,pz=-43+Math.sin(angle)*6.1;const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.42,.62,2.8,8),new THREE.MeshStandardMaterial({color:activeCity.accent,roughness:.58,metalness:.16}));pillar.position.set(px,1.4,pz);pillar.castShadow=true;scene.add(pillar);const crown=new THREE.Mesh(new THREE.OctahedronGeometry(.42),new THREE.MeshStandardMaterial({color:cityDungeonBoss.color,emissive:cityDungeonBoss.color,emissiveIntensity:.5}));crown.position.set(px,3.05,pz);scene.add(crown);colliders.push({x:px,z:pz,r:.7});}
    addNpc("dungeon-"+cityDungeonBoss.id,cityDungeonBoss.name,18,-43,cityDungeonBoss.color,activeCity.accent,cityDungeonBoss.lore,"dungeon-boss",{dungeonBossId:cityDungeonBoss.id,cityId:activeCity.id,city:activeCity.city,faction:cityDungeonBoss.faction,traveler:cityDungeonBoss.name,title:cityDungeonBoss.title,lore:cityDungeonBoss.lore,district:cityDungeonBoss.district,color:cityDungeonBoss.color});
   }
   pendingWildSognatori=(activeCity.wildRoster||[]).filter(character=>character.id!==districtGuideRosterId&&!isExcludedArabniteSognatore(character));
   addChest(activeCity.id+"-city-chest","Scrigno di "+activeCity.city,0,-3,"Un dono custodito dai Sognatori di "+activeCity.city+".",{cityId:activeCity.id});
   addGate(0,-72);
   const frontierMarker=new THREE.Group();
   const frontierStone=new THREE.MeshStandardMaterial({color:activeCity.accent,emissive:activeCity.accent,emissiveIntensity:.14,roughness:.52});
   const frontierObelisk=new THREE.Mesh(new THREE.CylinderGeometry(.32,.58,2.6,6),frontierStone);frontierObelisk.position.y=1.3;frontierObelisk.castShadow=true;frontierMarker.add(frontierObelisk);
   const frontierCrown=new THREE.Mesh(new THREE.OctahedronGeometry(.72),frontierStone);frontierCrown.position.y=2.95;frontierMarker.add(frontierCrown);
   frontierMarker.position.set(0,0,-58);scene.add(frontierMarker);colliders.push({x:0,z:-58,r:.82});
   interactables.push({type:"frontier-lore",id:activeCity.id+"-frontier-lore",name:"Stele del Confine",dialogue:"La stele racconta le antiche storie della fazione "+activeCity.faction+" e indica i sentieri più remoti del distretto.",position:frontierMarker.position,cityId:activeCity.id,city:activeCity.city,faction:activeCity.faction});
   const scatterMat=mat(activeCity.accent);
   for(let i=0;i<16;i++){
    const angle=i*2.399,distance=18+(i%3)*2,x=Math.cos(angle)*distance,z=-15+Math.sin(angle)*distance;if(activeCity.id==="arabnite"&&x>-34&&x<0&&z>-63&&z<-23)continue;
    if(activeCity.biome==="forest"||activeCity.biome==="coffee"){tree(x,z,.65+(i%3)*.16);}
    else if(activeCity.biome==="lava"){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.8+(i%3)*.3),dark);rock.position.set(x,.5,z);rock.castShadow=true;scene.add(rock);const flame=new THREE.Mesh(new THREE.ConeGeometry(.18,.7,6),glow);flame.position.set(x,.9,z);scene.add(flame);}
    else if(activeCity.biome==="circuit"){const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,3+(i%3),8),scatterMat);p.position.set(x,1.6,z);scene.add(p);}
    else if(activeCity.biome==="cloud"){const cloud=new THREE.Mesh(new THREE.SphereGeometry(1.1+(i%3)*.2,10,8),leaf2);cloud.position.set(x,3+(i%3),z);scene.add(cloud);}
    else if(activeCity.id==="arabnite"){arabniteVegetation(x,z,.82+(i%3)*.16,i);}
     else if(activeCity.biome==="sun"||activeCity.biome==="desert"){const cactus=new THREE.Mesh(new THREE.CylinderGeometry(.28,.4,2.5,7),leaf);cactus.position.set(x,1.25,z);scene.add(cactus);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,1,6),leaf);arm.position.set(x+side*.35,1.5,z);arm.rotation.z=side*.7;scene.add(arm);}}
    else if(activeCity.biome==="candy"){const sweet=new THREE.Mesh(new THREE.SphereGeometry(.8+(i%2)*.25,10,8),scatterMat);sweet.position.set(x,1.2,z);scene.add(sweet);}
    else if(activeCity.biome==="ocean"){const coral=new THREE.Mesh(new THREE.ConeGeometry(.45,2.3,6),scatterMat);coral.position.set(x,1.15,z);scene.add(coral);}
    else if(activeCity.id==="salato"){const saltShades=["#fff1e9","#f3c6bb","#df9e91","#f8ded3"];for(let shard=0;shard<3;shard++){const mineral=new THREE.MeshStandardMaterial({color:saltShades[(i+shard)%saltShades.length],roughness:.3,metalness:.08});const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.72+shard*.18),mineral);crystal.position.set(x+(shard-1)*.42,.85+shard*.18,z+(shard%2?-.22:.22));crystal.scale.set(.78,1.9+shard*.22,.78);crystal.rotation.y=(i+shard)*.45;crystal.castShadow=true;scene.add(crystal);}}else if(activeCity.biome==="mountain"||activeCity.biome==="crystal"){const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.8+(i%3)*.25),scatterMat);crystal.position.set(x,1,z);crystal.scale.y=1.8;scene.add(crystal);}
    else {const rune=new THREE.Mesh(new THREE.TorusGeometry(.45,.08,6,16),scatterMat);rune.position.set(x,1.2,z);scene.add(rune);}
   }
   // Secondo anello di esplorazione: scenari coerenti con il bioma di ciascun distretto.
   for(let i=0;i<18;i++){
    const angle=i*2.399963229728653,distance=9+(i%4)*2.1,x=Math.cos(angle)*distance,z=-43+Math.sin(angle)*distance;if(activeCity.id==="arabnite"&&x>-34&&x<0&&z>-63&&z<-23)continue;
    if(activeCity.biome==="forest"||activeCity.biome==="coffee"){tree(x,z,.72+(i%3)*.14);}
    else if(activeCity.biome==="lava"){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(1+(i%3)*.25),dark);rock.position.set(x,.55,z);rock.castShadow=true;scene.add(rock);const flame=new THREE.Mesh(new THREE.ConeGeometry(.22,.85,6),glow);flame.position.set(x,1.05,z);scene.add(flame);}
    else if(activeCity.biome==="circuit"){const p=new THREE.Mesh(new THREE.CylinderGeometry(.14,.24,3.2+(i%3),8),scatterMat);p.position.set(x,1.7,z);scene.add(p);}
    else if(activeCity.biome==="cloud"){const cloud=new THREE.Mesh(new THREE.SphereGeometry(1.25+(i%3)*.2,10,8),leaf2);cloud.position.set(x,3+(i%3),z);scene.add(cloud);}
    else if(activeCity.id==="arabnite"){arabniteVegetation(x,z,.9+(i%4)*.13,i+2);}
     else if(activeCity.biome==="sun"||activeCity.biome==="desert"){const cactus=new THREE.Mesh(new THREE.CylinderGeometry(.3,.44,2.8,7),leaf);cactus.position.set(x,1.4,z);scene.add(cactus);}
    else if(activeCity.biome==="candy"){const sweet=new THREE.Mesh(new THREE.SphereGeometry(.9+(i%2)*.2,10,8),scatterMat);sweet.position.set(x,1.25,z);scene.add(sweet);}
    else if(activeCity.biome==="ocean"){const coral=new THREE.Mesh(new THREE.ConeGeometry(.52,2.6,6),scatterMat);coral.position.set(x,1.3,z);scene.add(coral);}
    else if(activeCity.id==="salato"){for(let shard=0;shard<3;shard++){const mineral=new THREE.Mesh(new THREE.OctahedronGeometry(.75+shard*.16),new THREE.MeshStandardMaterial({color:["#fff1e9","#f3c6bb","#df9e91"][(i+shard)%3],roughness:.3,metalness:.08}));mineral.position.set(x+(shard-1)*.4,.95+shard*.2,z);mineral.scale.y=1.9;scene.add(mineral);}}
    else {const rune=new THREE.Mesh(new THREE.TorusGeometry(.5,.09,6,16),scatterMat);rune.position.set(x,1.3,z);scene.add(rune);}
   }
   // Distinctive, unmistakable environmental silhouettes for the four elemental districts.
   if(activeCity.id==="demone"){
    // Tre habitat 3D permanenti, collocati dentro l'anello montuoso.
    const addHabitatSign=(id,title,x,z,color)=>{
     const post=new THREE.Mesh(new THREE.CylinderGeometry(.13,.18,2.4,8),mat("#684632"));post.position.set(x,1.2,z);post.castShadow=true;scene.add(post);
     const trim=new THREE.Mesh(new THREE.BoxGeometry(4.95,1.18,.12),new THREE.MeshStandardMaterial({color,metalness:.18,roughness:.5}));trim.position.set(x,2.25,z-.12);scene.add(trim);
     const board=new THREE.Mesh(new THREE.BoxGeometry(4.65,.9,.16),mat("#3a2528"));board.position.set(x,2.25,z+.04);scene.add(board);
     for(const side of [-1,1]){const nail=new THREE.Mesh(new THREE.SphereGeometry(.07,8,8),new THREE.MeshStandardMaterial({color:"#f3d18c",metalness:.7,roughness:.25}));nail.position.set(x+side*2.15,2.25,z+.15);scene.add(nail);}
     interactables.push({type:"city-special",id:"braciombra-habitat-sign-"+id,name:"Cartello dell’habitat",dialogue:"Questo è "+title+". Qui puoi incontrare "+({shoboshi:"Shoboshi",pepe:"Pepe",cenere:"Cenere"}[id])+" nel suo ambiente naturale.",cityId:"demone",city:"Braciombra",position:new THREE.Vector3(x,0,z+1.5)});
    };
    // Laghetto termale: acqua turchese, bordo in pietra e vapori.
    {
     const x=-47,z=-112,stoneMat=mat("#55434a"),waterMat=new THREE.MeshStandardMaterial({color:"#45c6c2",emissive:"#167c83",emissiveIntensity:.42,roughness:.2,metalness:.12});
     const basin=new THREE.Mesh(new THREE.CylinderGeometry(5.2,5.6,.55,32),stoneMat);basin.position.set(x,.22,z);scene.add(basin);
     const water=new THREE.Mesh(new THREE.CircleGeometry(4.75,40),waterMat);water.rotation.x=-Math.PI/2;water.position.set(x,.53,z);scene.add(water);
     const rim=new THREE.Mesh(new THREE.TorusGeometry(5,.18,10,48),new THREE.MeshStandardMaterial({color:"#b9fff0",emissive:"#48c9c4",emissiveIntensity:.55}));rim.rotation.x=Math.PI/2;rim.position.set(x,.58,z);scene.add(rim);
     for(let i=0;i<5;i++){const steam=new THREE.Mesh(new THREE.SphereGeometry(.38+(i%2)*.12,10,8),new THREE.MeshBasicMaterial({color:"#e5ffff",transparent:true,opacity:.58}));steam.position.set(x-2+i,1.35+(i%3)*.35,z-1+(i%2)*1.5);scene.add(steam);}
     addHabitatSign("shoboshi","Laghetto delle Acque Termali",x,z-8,"#65e3dc");
    }
    // Prato dei loti neri: specchio d'acqua scuro e corolle violacee.
    {
     const x=47,z=-112,soil=mat("#252435"),waterMat=new THREE.MeshStandardMaterial({color:"#343047",roughness:.24,metalness:.08});
     const pond=new THREE.Mesh(new THREE.CylinderGeometry(5.1,5.35,.32,32),soil);pond.position.set(x,.16,z);scene.add(pond);
     const water=new THREE.Mesh(new THREE.CircleGeometry(4.7,36),waterMat);water.rotation.x=-Math.PI/2;water.position.set(x,.34,z);scene.add(water);
     const stemMat=mat("#50664c"),petalMat=new THREE.MeshStandardMaterial({color:"#171321",emissive:"#4b3265",emissiveIntensity:.35,roughness:.4});
     for(let i=0;i<9;i++){const a=i*2.399,radius=1.2+(i%3)*1.05,px=x+Math.cos(a)*radius,pz=z+Math.sin(a)*radius;const stem=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,.8,6),stemMat);stem.position.set(px,.72,pz);scene.add(stem);for(let p=0;p<7;p++){const angle=p*Math.PI*2/7,petal=new THREE.Mesh(new THREE.SphereGeometry(.32,8,7),petalMat);petal.scale.set(.7,.35,1.25);petal.position.set(px+Math.cos(angle)*.32,.98,pz+Math.sin(angle)*.32);scene.add(petal);}const core=new THREE.Mesh(new THREE.SphereGeometry(.12,8,8),new THREE.MeshBasicMaterial({color:"#d5b5ff"}));core.position.set(px,1.02,pz);scene.add(core);}
     addHabitatSign("pepe","Prato dei Loti Neri",x,z-8,"#b99be8");
    }
    // Vulcano delle ceneri: cono basaltico, cratere lavico e braci.
    {
     const x=0,z=-137,baseMat=mat("#4b3b40"),lavaMat=new THREE.MeshStandardMaterial({color:"#ff6538",emissive:"#f0441d",emissiveIntensity:1.6,roughness:.35});
     const base=new THREE.Mesh(new THREE.CylinderGeometry(6.1,7,.8,9),baseMat);base.position.set(x,.4,z);scene.add(base);
     const cone=new THREE.Mesh(new THREE.ConeGeometry(5.4,7.8,9),new THREE.MeshStandardMaterial({color:"#765052",roughness:.94}));cone.position.set(x,4.1,z);cone.castShadow=true;scene.add(cone);
     const crater=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.1,.22,16),lavaMat);crater.position.set(x,7.45,z);scene.add(crater);
     const glow=new THREE.PointLight("#ff6334",2.4,18);glow.position.set(x,5.3,z);scene.add(glow);
     for(let i=0;i<12;i++){const a=i*2.399,ember=new THREE.Mesh(new THREE.OctahedronGeometry(.16+(i%3)*.06),new THREE.MeshBasicMaterial({color:i%2?"#ffb05b":"#f45a32"}));ember.position.set(x+Math.cos(a)*(3.4+(i%2)),1.1+(i%4)*.35,z+Math.sin(a)*(3.4+(i%2)));scene.add(ember);}
     addHabitatSign("cenere","Vulcano delle Ceneri",x,z-10,"#ff9b67");
    }
    const flameCore=new THREE.MeshStandardMaterial({color:"#fff2a1",emissive:"#ff9a32",emissiveIntensity:2.4,roughness:.25});
    const flameOuter=new THREE.MeshStandardMaterial({color:"#ff542b",emissive:"#d92713",emissiveIntensity:1.6,transparent:true,opacity:.9,roughness:.3});
    const emberMat=new THREE.MeshBasicMaterial({color:"#ffb347"});
    [[-17,-7],[17,-7],[-18,-23],[18,-23],[-9,-34],[9,-34],[0,2]].forEach(([x,z],i)=>{
     const brazier=new THREE.Group();brazier.position.set(x,0,z);
     const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.72,.9,.42,10),dark);bowl.position.y=.35;brazier.add(bowl);
     const outer=new THREE.Mesh(new THREE.ConeGeometry(.52,1.65,7),flameOuter);outer.position.y=1.35;outer.rotation.z=(i%2?.1:-.1);brazier.add(outer);
     const inner=new THREE.Mesh(new THREE.ConeGeometry(.27,1.12,7),flameCore);inner.position.set(0,1.25,.02);brazier.add(inner);
     for(let tongue=0;tongue<3;tongue++){const lick=new THREE.Mesh(new THREE.ConeGeometry(.16,.78,6),tongue===1?flameCore:flameOuter);const a=tongue*Math.PI*2/3;lick.position.set(Math.cos(a)*.23,1.22,Math.sin(a)*.23);lick.rotation.z=Math.cos(a)*.24;lick.rotation.x=Math.sin(a)*.2;lick.name="brazier-flame-"+tongue;brazier.add(lick);}
     const light=new THREE.PointLight("#ff642e",2.5,12);light.position.y=1.5;brazier.add(light);scene.add(brazier);
      torchTargets.push({x,z,light,flames:[outer,inner,...brazier.children.filter((part)=>part.name.startsWith("brazier-flame-"))],lit:true,baseIntensity:2.5,maxIntensity:4.2});
     for(let e=0;e<4;e++){const ember=new THREE.Mesh(new THREE.SphereGeometry(.055,6,5),emberMat);ember.position.set(x+(e-1.5)*.22,1.8+(e%2)*.3,z+(i%2)*.2);scene.add(ember);}
    });
    for(let i=0;i<8;i++){const x=(i%2?1:-1)*(7+(i%4)*3),z=-5-Math.floor(i/2)*8;const crack=new THREE.Mesh(new THREE.BoxGeometry(.16,.035,3.8),new THREE.MeshBasicMaterial({color:"#ff5b2e"}));crack.position.set(x,.22,z);crack.rotation.y=(i%3)*.35;scene.add(crack);}
   }
   if(activeCity.id==="marino"){
    // Fantastical underwater sky: bioluminescent stars and drifting water-clouds.
    // These stay above the playable reef so they read as an overhead atmosphere,
    // while the deep-ocean fog and seabed remain visible below.
    const starCoreMat=new THREE.MeshBasicMaterial({color:"#c8ffff"});
    const starGlowMat=new THREE.MeshBasicMaterial({color:"#65e8f2",transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false});
    for(let i=0;i<58;i++){
     const angle=i*2.399,ring=31+(i%5)*4.1,x=Math.cos(angle)*ring,y=15+(i%7)*2.1,z=-27+Math.sin(angle)*ring;
     const star=new THREE.Group();star.position.set(x,y,z);
     const core=new THREE.Mesh(new THREE.SphereGeometry(.055+(i%4)*.018,8,7),starCoreMat);star.add(core);
     const halo=new THREE.Mesh(new THREE.SphereGeometry(.16+(i%3)*.035,8,7),starGlowMat);star.add(halo);
     star.userData.phase=i*.73;star.userData.baseScale=1;
     scene.add(star);underwaterSkyStars.push(star);
    }
    const waterCloudMat=new THREE.MeshStandardMaterial({color:"#80e9ef",emissive:"#167f9a",emissiveIntensity:.42,transparent:true,opacity:.2,roughness:.22,metalness:.08,depthWrite:false});
    const waterCloudHighlight=new THREE.MeshStandardMaterial({color:"#c8ffff",emissive:"#4bd9e8",emissiveIntensity:.3,transparent:true,opacity:.13,roughness:.18,depthWrite:false});
    for(let i=0;i<9;i++){
     const angle=i*2.399,radius=18+(i%4)*4.5,x=Math.cos(angle)*radius,z=-15+Math.sin(angle)*radius;
     const cloud=new THREE.Group();cloud.position.set(x,11+(i%3)*2.2,z);cloud.rotation.y=angle*.3;
     for(let puff=0;puff<6;puff++){
      const size=.95+(puff%3)*.34;
      const body=new THREE.Mesh(new THREE.SphereGeometry(size,12,10),puff%2?waterCloudMat:waterCloudHighlight);
      body.position.set((puff-2.5)*.72,Math.sin(puff*1.7)*.32,Math.cos(puff*1.2)*.34);
      body.scale.set(1.25,.62,.82);cloud.add(body);
     }
     cloud.userData.phase=i*.91;cloud.userData.baseY=cloud.position.y;
     scene.add(cloud);underwaterWaterClouds.push(cloud);
    }
    const skyGlow=new THREE.PointLight("#48dce9",.72,58);skyGlow.position.set(0,15,-18);scene.add(skyGlow);
    const kelpMat=new THREE.MeshStandardMaterial({color:"#287f72",roughness:.72,side:THREE.DoubleSide});
    const bubbleMat=new THREE.MeshBasicMaterial({color:"#b9f4f4",transparent:true,opacity:.48});
    for(let i=0;i<22;i++){
     const angle=i*2.399,radius=17+(i%4)*2,x=Math.cos(angle)*radius,z=-15+Math.sin(angle)*radius;
     const stem=new THREE.Mesh(new THREE.CylinderGeometry(.045,.11,2.4+(i%3)*.65,6),kelpMat);stem.position.set(x,1.25+(i%2)*.25,z);stem.rotation.z=Math.sin(i)*.22;scene.add(stem);
     for(let leafIndex=0;leafIndex<3;leafIndex++){const frond=new THREE.Mesh(new THREE.ConeGeometry(.22,.95,6),kelpMat);frond.position.set(x+(leafIndex-1)*.28,1.2+leafIndex*.55,z);frond.rotation.z=(leafIndex-1)*.55;scene.add(frond);}
     if(i%2===0){const bubble=new THREE.Mesh(new THREE.SphereGeometry(.12+(i%3)*.04,8,7),bubbleMat);bubble.position.set(x+.45,2.4+(i%4)*.35,z+.2);scene.add(bubble);}
    }
    const seabedMat=new THREE.MeshStandardMaterial({color:"#1c5367",roughness:.94});
    const coralMat=new THREE.MeshStandardMaterial({color:"#e58d9b",roughness:.62});
    const deepCoralMat=new THREE.MeshStandardMaterial({color:"#4c9eaa",roughness:.7});
    for(let i=0;i<10;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.8+(i%3)*.3),seabedMat);const angle=i*2.4;rock.position.set(Math.cos(angle)*20,.35,-15+Math.sin(angle)*20);rock.scale.y=.55;scene.add(rock);}
    for(let i=0;i<12;i++){const angle=i*2.399,radius=13+(i%4)*2,x=Math.cos(angle)*radius,z=-15+Math.sin(angle)*radius;const coralGroup=new THREE.Group();coralGroup.position.set(x,0,z);for(let branch=0;branch<4;branch++){const height=1.1+(branch%3)*.55;const stem=new THREE.Mesh(new THREE.CylinderGeometry(.07,.14,height,6),i%2?coralMat:deepCoralMat);stem.position.set((branch-1.5)*.22,height/2,0);stem.rotation.z=(branch-1.5)*.16;coralGroup.add(stem);const tip=new THREE.Mesh(new THREE.SphereGeometry(.16,8,7),i%2?coralMat:deepCoralMat);tip.position.set((branch-1.5)*.22,height,0);coralGroup.add(tip);}scene.add(coralGroup);}
    const abyssGlow=new THREE.PointLight("#2b9db9",1.6,42);abyssGlow.position.set(0,7,-18);scene.add(abyssGlow);
   }
   if(activeCity.id==="nuvola"){
    const cloudMat=new THREE.MeshStandardMaterial({color:"#f2f8ff",roughness:1,transparent:true,opacity:.88});
    const cloudShadow=new THREE.MeshStandardMaterial({color:"#b9d1e4",roughness:1,transparent:true,opacity:.5});
    for(let i=0;i<18;i++){
     const angle=i*2.399,radius=20+(i%3)*2.5,x=Math.cos(angle)*radius,z=-15+Math.sin(angle)*radius;
     const cloud=new THREE.Group();cloud.position.set(x,.3+(i%4)*.65,z);
     for(let puff=0;puff<4;puff++){const sphere=new THREE.Mesh(new THREE.SphereGeometry(.95+(puff%2)*.25,10,8),puff===0?cloudShadow:cloudMat);sphere.position.set((puff-1.5)*.68,(puff%2)*.32,Math.sin(puff)*.25);cloud.add(sphere);}
     scene.add(cloud);
    }
    const islandMat=new THREE.MeshStandardMaterial({color:"#7d9eae",roughness:.9});
    const cloudFloor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:"#d7eafa",transparent:true,opacity:.2,roughness:1}));cloudFloor.rotation.x=-Math.PI/2;cloudFloor.position.y=-1.05;scene.add(cloudFloor);
    for(let i=0;i<5;i++){const angle=i*Math.PI*2/5,radius=16+(i%2)*5,x=Math.cos(angle)*radius,z=-15+Math.sin(angle)*radius;const island=new THREE.Mesh(new THREE.CylinderGeometry(2.2,1.1,1.5,7),islandMat);island.position.set(x,-.45,z);island.rotation.z=.12;scene.add(island);const grass=new THREE.Mesh(new THREE.CylinderGeometry(2.18,2.18,.16,7),mat("#b7d4d0"));grass.position.set(x,.36,z);scene.add(grass);const underside=new THREE.Mesh(new THREE.ConeGeometry(1.15,2.5,7),islandMat);underside.position.set(x,-2.25,z);scene.add(underside);}
   }
   if(activeCity.id==="natura"){
    // Dense forest wall around the walkable village, with tall canopy layers.
    for(let i=0;i<26;i++){const angle=i*Math.PI*2/26,radius=25+(i%3)*2,x=Math.cos(angle)*radius,z=-15+Math.sin(angle)*radius;tree(x,z,1.45+(i%4)*.22);}
    const canopyMat=new THREE.MeshStandardMaterial({color:"#315f3b",roughness:1,transparent:true,opacity:.16,side:THREE.DoubleSide});
    const canopy=new THREE.Mesh(new THREE.CircleGeometry(27,48),canopyMat);canopy.rotation.x=-Math.PI/2;canopy.position.y=8.5;scene.add(canopy);
    const ancientTrunkMat=new THREE.MeshStandardMaterial({color:"#4d3929",roughness:1});
    for(const [x,z,height] of [[-21,-18,8],[21,-18,9],[-18,-34,7],[18,-34,8]]){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.55,.95,height,8),ancientTrunkMat);trunk.position.set(x,height/2,z);trunk.castShadow=true;scene.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(3.2,1),new THREE.MeshStandardMaterial({color:"#315f3b",roughness:1}));crown.position.set(x,height+1,z);crown.scale.set(1.35,.72,1.15);crown.castShadow=true;scene.add(crown);colliders.push({x,z,r:1.15});}
   }
   if(activeCity.id==="arabnite"){[[-10,-5],[10,-5],[-10,-22],[10,-22],[0,-31]].forEach(([x,z],index)=>addArabniteJar(x,z,index+1));}
   if(activeCity.id==="arabnite"){
    [["first-pack-01",-14,-8],["first-pack-02",14,-8],["first-pack-03",-14,-25],["first-pack-04",14,-25],["first-pack-05",0,-36]].forEach(([id,x,z])=>addArabnitePackPickup(id,x,z));
    addNpc("arabnite-brama","Brama · Bazar delle Bustine",-4,-4,"#9d5a78","#d5a45c","Da me puoi acquistare bustine Default con le monete del bazar.","arabnite-album");
    addNpc("arabnite-trix","Trix · Commerciante dei Doppioni",4,-4,"#8262a8","#d6bd78","Compro i doppioni degli artwork e ti restituisco una moneta.","arabnite-album");
    addNpc("arabnite-adli","Adli · Inventore del Gioco",0,-1,"#b08c5b","#7554a4","Completa l'album dei 64 artwork e torna da me per ricevere tre carte originali numerate.","arabnite-album");
   }
   // Removed oversized floating dark sign; it was visible as a suspended black barrier in every district.
  }

  if(cityMode){
   buildCityWorld(city);
   // Cielo stellato e nuvole cromatiche leggere in tutti i 13 distretti.
   const districtStarPositions=[];
   for(let i=0;i<156;i++){
    const angle=i*2.399963229728653;
    const radius=48+(i%9)*3.1;
    districtStarPositions.push(Math.cos(angle)*radius,16+(i%13)*2.35,-15+Math.sin(angle)*radius);
   }
   const districtStarGeometry=new THREE.BufferGeometry();
   districtStarGeometry.setAttribute("position",new THREE.Float32BufferAttribute(districtStarPositions,3));
   const districtStarMaterial=new THREE.PointsMaterial({color:"#fff4d8",size:.2,transparent:true,opacity:.68,sizeAttenuation:true,depthWrite:false});
   const districtStarField=new THREE.Points(districtStarGeometry,districtStarMaterial);
   districtStarField.frustumCulled=false;
   scene.add(districtStarField);
   const cloudPalettes=city.id==="nuvola"
    ? ["#fff0f5","#ffe4d2","#d9f4f0","#e8ddff","#fff4d6"]
    : [city.accent||"#d8e8e8",city.accent||"#d8e8e8",city.accent||"#d8e8e8"];
   const cloudTint=new THREE.Color(city.accent||"#d8e8e8");
   const cloudShadowTint=cloudTint.clone().multiplyScalar(.58);
   for(let i=0;i<11;i++){
    const angle=i*2.399963229728653;
    const radius=27+(i%4)*2.8;
    const cloud=new THREE.Group();
    cloud.position.set(Math.cos(angle)*radius,8+(i%4)*2.15,-27+Math.sin(angle)*radius);
    cloud.userData.phase=i*.83;
    cloud.userData.baseY=cloud.position.y;
    for(let puff=0;puff<5;puff++){
     const color=city.id==="nuvola"?cloudPalettes[(i+puff)%cloudPalettes.length]:(puff===0?cloudShadowTint:cloudPalettes[(i+puff)%cloudPalettes.length]);
     const material=new THREE.MeshStandardMaterial({color,roughness:1,transparent:true,opacity:puff===0?.12:.19,depthWrite:false});
     const sphere=new THREE.Mesh(new THREE.SphereGeometry(.95+(puff%3)*.28,10,8),material);
     sphere.position.set((puff-2)*.78,Math.sin(puff*1.6+i*.4)*.24,Math.cos(puff*1.2+i*.3)*.3);
     sphere.scale.set(1.35,.72,.92);
     cloud.add(sphere);
    }
    scene.add(cloud);
    districtSkyClouds.push(cloud);
   }
   // Catena montuosa colorata dalla fazione: confine fisico continuo, senza pareti invisibili.
   const borderMountainMaterial=new THREE.MeshStandardMaterial({color:city.accent||"#9aa8a0",emissive:city.accent||"#9aa8a0",emissiveIntensity:.08,roughness:.96});
   const ridgePoints=[];
   const ridgeHalfWidth=braciombraMode?72:36,ridgeMinZ=braciombraMode?-156:-78,ridgeMaxZ=braciombraMode?50:25,ridgeStep=braciombraMode?10.4:5.2;
   for(let z=ridgeMinZ;z<=ridgeMaxZ;z+=ridgeStep){ridgePoints.push([-ridgeHalfWidth,z],[ridgeHalfWidth,z]);}
   for(let x=-ridgeHalfWidth;x<=ridgeHalfWidth;x+=ridgeStep){ridgePoints.push([x,ridgeMinZ],[x,ridgeMaxZ]);}
   // Broad overlapping hill forms create a continuous rounded skyline instead
   // of the old alternating, jagged/zig-zag mountain silhouette.
   ridgePoints.forEach(([x,z])=>{
    const alongX=Math.abs(z-ridgeMinZ)<.1||Math.abs(z-ridgeMaxZ)<.1;
    const peak=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),borderMountainMaterial);
    peak.position.set(x,3.35,z);
    peak.scale.set((alongX?6.1:4.9)*(braciombraMode?2:1),6.6,(alongX?4.9:6.1)*(braciombraMode?2:1));
    peak.castShadow=true;peak.receiveShadow=true;scene.add(peak);
   });
   // Collider rettangolari sovrapposti: nessun varco tra i massi e nessuna barriera invisibile lontana dal paesaggio.
   for(let z=ridgeMinZ;z<=ridgeMaxZ;z+=ridgeStep){colliders.push({type:"rect",x:-ridgeHalfWidth,z,hw:braciombraMode?7.4:3.7,hd:braciombraMode?6.3:3.15},{type:"rect",x:ridgeHalfWidth,z,hw:braciombraMode?7.4:3.7,hd:braciombraMode?6.3:3.15});}
   for(let x=-ridgeHalfWidth;x<=ridgeHalfWidth;x+=ridgeStep){colliders.push({type:"rect",x,z:ridgeMinZ,hw:braciombraMode?6.3:3.15,hd:braciombraMode?7.4:3.7},{type:"rect",x,z:ridgeMaxZ,hw:braciombraMode?6.3:3.15,hd:braciombraMode?7.4:3.7});}
  }
  else   if(stage===0){
   for(let i=0;i<10;i++){
    const x=(i%2?-1:1)*(5.5+(i%3)*1.1),z=-4-i*3.2;
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.2,.26,.22,8),stone);base.position.set(x,.11,z);scene.add(base);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.08,.11,2.2,8),trunk);post.position.set(x,1.2,z);post.castShadow=true;scene.add(post);colliders.push({x,z,r:.35});
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.24,14,12),new THREE.MeshStandardMaterial({color:"#ffe3a2",emissive:"#f6a83c",emissiveIntensity:1.4,roughness:.2}));lamp.position.set(x,2.32,z);scene.add(lamp);lanterns.push(lamp);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,6,20),new THREE.MeshBasicMaterial({color:"#f6d58e"}));halo.position.set(x,2.32,z);halo.rotation.x=Math.PI/2;scene.add(halo);
    const light=new THREE.PointLight("#ffc96f",.85,7);light.position.set(x,2.25,z);scene.add(light);
     const flameMaterial=new THREE.MeshStandardMaterial({color:"#ffb34f",emissive:"#ff762e",emissiveIntensity:2.2,transparent:true,opacity:.94,roughness:.28});
     const flame=new THREE.Mesh(new THREE.ConeGeometry(.13,.38,7),flameMaterial);flame.position.set(x,2.17,z);flame.visible=false;scene.add(flame);
     torchTargets.push({x,z,light,flames:[flame],lit:false,baseIntensity:.85,maxIntensity:2.2});
   }
   for(let i=0;i<25;i++){const x=((i*17)%43)-21,z=-((i*13)%48)-3;if(Math.abs(x)>5)tree(x,z,.65+((i%4)*.15))}
   building(-8,-10);building(8,-12);
   addNpc("lanternKeeper","Custode delle Lanterne",3,-5,"#d08b55","#664c82","Le rune si sono risvegliate. Cerca il sentiero nel bosco e raccogli indizi.");
   addNpc("townGuide","Guida di Lumequieto",-4,-8,"#7b9c76","#8b5540","La piazza è solo il primo passo. Il bosco custodisce un tesoro.");
   addChest("plazaCache","Scrigno della Piazza",-6,-18,"Un piccolo dono per chi esplora Lumequieto.");
   const fountain=new THREE.Group(),basin=new THREE.Mesh(new THREE.CylinderGeometry(1.22,1.42,.42,32),stone),water=new THREE.Mesh(new THREE.CircleGeometry(1.08,32),new THREE.MeshStandardMaterial({color:"#6ec6d4",transparent:true,opacity:.88,roughness:.2,metalness:.18})),column=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,1.25,12),mat("#a9784b")),orb=new THREE.Mesh(new THREE.SphereGeometry(.34,18,16),new THREE.MeshStandardMaterial({color:"#b9f1e8",emissive:"#55c9b5",emissiveIntensity:.8,roughness:.18}));
   basin.position.y=.25;water.rotation.x=-Math.PI/2;water.position.y=.49;column.position.y=.95;orb.position.y=1.65;fountain.add(basin,water,column,orb);fountain.position.set(3.8,0,-15);scene.add(fountain);colliders.push({x:3.8,z:-15,r:1.75});const fountainLight=new THREE.PointLight("#77d7db",1.1,7);fountainLight.position.set(3.8,1.3,-15);scene.add(fountainLight);
   for(let i=0;i<26;i++){const x=-5+(i%7)*1.55,z=-21+Math.floor(i/7)*1.15;if(Math.abs(x)<4.8){const stem=new THREE.Mesh(new THREE.CylinderGeometry(.018,.025,.22,5),mat("#4d8c4c"));stem.position.set(x,.11,z);scene.add(stem);const bloom=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),mat(["#f3c7d0","#f5dc8a","#d7c3f4","#fff0d2"][i%4]));bloom.position.set(x,.25,z);scene.add(bloom)}}
   addGate(0,-32);
  }
  if(stage===1){for(let i=0;i<64;i++){const x=((i*17)%49)-24,z=-((i*13)%52)-2;if(Math.abs(x)>4.2&&!(Math.abs(x-7)<3&&Math.abs(z+15)<4))tree(x,z,.75+((i%5)*.12))}const stream=new THREE.Mesh(new THREE.PlaneGeometry(4,48),mat("#579ab6"));stream.rotation.x=-Math.PI/2;stream.position.set(7,.04,-20);scene.add(stream);colliders.push({type:"rect",x:7,z:-5.5,hw:2,hd:7.5},{type:"rect",x:7,z:-28,hw:2,hd:11});const bridge=new THREE.Mesh(new THREE.BoxGeometry(5,.35,4),mat("#9b704a"));bridge.position.set(7,.25,-15);scene.add(bridge);for(let i=0;i<8;i++){const x=(i%2?9:5),z=-9-i*3;if(Math.abs(x-7)<3&&Math.abs(z+15)<3)continue;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.45+(i%3)*.16,0),stone);rock.position.set(x,.3,z);scene.add(rock);colliders.push({x,z,r:.6})}addNpc("cartographer","Cartografa del Bosco",-3,-17,"#719a65","#8b5540","Le lanterne segnano il sentiero. Il sigillo si trova oltre le rovine.");addNpc("forestGuardian","Custode delle Radici",-10,-25,"#557b45","#b6d78b","Hai seguito le tracce fino al cuore del bosco. Dimostra di saper proteggere ciò che cresce.","dungeon-boss",{dungeonBossId:"forest-guardian",cityId:"lumequieto",city:"Lumequieto",faction:"Natura",traveler:"Custode delle Radici",title:"Guardiano del Bosco",lore:"Le radici si intrecciano sotto l’arena. Il Custode protegge il passaggio verso l’Archivio.",district:"Bosco dei Sussurri"});addChest("forestChest","Scrigno del Bosco",10,-21,"Uno scrigno nascosto: una pozione e monete attendono chi lo trova.");addGate(0,-32)}
  if(stage===2){const tiles=mat("#8795a6");for(let i=0;i<8;i++){const slab=new THREE.Mesh(new THREE.BoxGeometry(8,.3,8),tiles);slab.position.set((i%2?4:-4),.05,-4-i*5);scene.add(slab)}for(let i=0;i<16;i++){const x=(i%2?1:-1)*(5+(i%4)),z=-5-i*2.1;const p=new THREE.Mesh(new THREE.CylinderGeometry(.4,.65,4.2,10),stone);p.position.set(x,2,z);p.castShadow=true;scene.add(p);colliders.push({x,z,r:.9})}addNpc("archivist","Archivista delle Rune",3,-12,"#8796b6","#473f70","Tre rune rispondono al sigillo. Non confondere il potere con la sua custodia.");addNpc("archiveSentinel","Sentinella dell'Archivio",8,-25,"#596b91","#d1c7f0","Le rune hanno riconosciuto i vostri indizi. Ora dimostrate di meritare la conoscenza custodita qui.","dungeon-boss",{dungeonBossId:"archive-sentinel",cityId:"lumequieto",city:"Lumequieto",faction:"Mago",traveler:"Sentinella dell'Archivio",title:"Custode della Conoscenza",lore:"Le pagine si sollevano come scudi. La Sentinella difende il sigillo che conduce alla sala finale.",district:"Archivio Sommerso"});addChest("archiveCache","Cassa dell'Archivio",-8,-20,"Una cassa sigillata tra le rovine.");addGate(0,-32)}
  if(stage===3){const arena=new THREE.Mesh(new THREE.CircleGeometry(15,48),mat("#40395f"));arena.rotation.x=-Math.PI/2;arena.position.y=.06;scene.add(arena);for(let r=4;r<=12;r+=4){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.16,12,64),new THREE.MeshBasicMaterial({color:r===4?"#f1b4ff":"#a99bff"}));ring.rotation.x=Math.PI/2;ring.position.y=.35;scene.add(ring)}for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*12,z=Math.sin(a)*12;const p=new THREE.Mesh(new THREE.CylinderGeometry(.55,.8,4,8),stone);p.position.set(x,2,z);scene.add(p);colliders.push({x,z,r:1.1})}addNpc("sealWatcher","Custode del Sigillo",0,-13,"#6f5d9d","#b7a5e8","Il Sigillo Vivente è l'ultima prova. La vostra squadra deve agire insieme.");addNpc("livingSeal","Sigillo Vivente",0,-23,"#40315f","#c6a9ff","Il sigillo pulsa al ritmo dei vostri passi. Superate la prova e Lumequieto riavrà la sua luce.","dungeon-boss",{dungeonBossId:"living-seal",cityId:"lumequieto",city:"Lumequieto",faction:"Luce",traveler:"Sigillo Vivente",title:"Prova finale · due fasi",lore:"Quando la sua energia scende a metà, il Sigillo risveglia la seconda forma. Solo una squadra unita può spezzare il vincolo.",district:"Sala del Sigillo"});addGate(0,-32)}
  // Register collision footprints from every solid static mesh in the built scene.
  // Ground planes, thin decals and open portal rings stay traversable.
  scene.updateMatrixWorld(true);
  scene.traverse((object)=>{
    if(!object.isMesh||!object.geometry||object.userData.skipAutoWorldCollision||object.geometry.type==="TorusGeometry"||object.geometry.type==="PlaneGeometry"||object.geometry.type==="CircleGeometry")return;
    object.geometry.computeBoundingBox();
    if(!object.geometry.boundingBox)return;
    const bounds=object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld);
    const height=bounds.max.y-bounds.min.y;
    const width=bounds.max.x-bounds.min.x;
    const depth=bounds.max.z-bounds.min.z;
    if(bounds.max.y<.18||bounds.min.y>1.85||height<.12||width<.12||depth<.12||(height<.55&&bounds.max.y<.7))return;
    colliders.push({type:"rect",x:(bounds.min.x+bounds.max.x)/2,z:(bounds.min.z+bounds.max.z)/2,hw:width/2,hd:depth/2});
  });
  pendingWildSognatori.forEach((sognatore,index,total)=>addWildSognatore(sognatore,index,total));
  // Creature volanti ambientali specifiche dei due distretti: non sono NPC
  // interagibili e restano in quota, sopra gli alberi e le terrazze.
  if(city?.id==="nuvola"){
   const flyPork=ROSTER.find((character)=>character.id==="flypork");
   if(flyPork)Array.from({length:4},(_,index)=>addSkySognatore(flyPork,index,4));
  }else if(city?.id==="natura"){
   const dodo=ROSTER.find((character)=>character.id==="dodo");
   if(dodo)Array.from({length:4},(_,index)=>addSkySognatore(dodo,index,4));
  }
  const avatar=new THREE.Group(),rig=new THREE.Group();const playerAbilityGlow=new THREE.PointLight("#d9f4ff",1.05,7,1.8);playerAbilityGlow.visible=["trix","lumen"].includes(abilityCharacterRef.current);scene.add(playerAbilityGlow);const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.85,4,8),mat("#3477a5"));body.position.y=1.1;body.castShadow=true;rig.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.34,12,10),mat("#e9c29b"));head.position.y=1.95;head.castShadow=true;rig.add(head);const cap=new THREE.Mesh(new THREE.ConeGeometry(.42,.55,8),mat("#6dbd72"));cap.position.y=2.28;cap.rotation.z=.2;rig.add(cap);const backpack=new THREE.Mesh(new THREE.BoxGeometry(.42,.55,.25),mat("#b88743"));backpack.position.set(0,1.15,-.36);rig.add(backpack);const armL=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.42,3,6),mat("#e9c29b")),armR=armL.clone();armL.position.set(-.52,1.12,0);armR.position.set(.52,1.12,0);rig.add(armL,armR);avatar.add(rig);const characterPlane=new THREE.Mesh(new THREE.PlaneGeometry(1.35,2.25),new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,alphaTest:.08}));characterPlane.position.set(0,1.15,.18);characterPlane.visible=false;avatar.add(characterPlane);characterPlaneRef.current=characterPlane;characterRigRef.current=rig;const initial=restorePositionRef.current||{x:0,y:0,z:3};avatar.position.set(THREE.MathUtils.clamp(Number(initial.x)||0,cityMode?(braciombraMode?-80:-44):-18,cityMode?(braciombraMode?80:44):18),THREE.MathUtils.clamp(Number(initial.y)||0,0,5.5),THREE.MathUtils.clamp(Number(initial.z??3),braciombraMode?-160:-90,braciombraMode?44:36));scene.add(avatar);
  camera.position.set(0,5,9);camera.lookAt(avatar.position);let cameraAngle=0,cameraPitch=.52;
  let keys={},move={x:0,z:0},running=true,last=0,lastFrame=0,walk=0,interact=false,currentZone=map.areaA,lastPositionSync=0,lastPositionSyncY=avatar.position.y,wasMoving=false,lastRemoteSync=0,jumpHeight=Math.max(0,avatar.position.y-getGroundHeight(avatar.position.x,avatar.position.z)),jumpVelocity=0,jumpRequested=false,abilityRequested=false,climbHeight=0,climbingWall=null,dashTimer=0,diveTimer=0,skateTimer=0,dashDirection=new THREE.Vector3();
  const keydown=e=>{if(controlsHiddenRef.current)return;const key=e.key.toLowerCase();keys[key]=true;if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key))e.preventDefault();if(key==="f"&&!e.repeat)abilityRequested=true;if(key==="e"||(key===" "&&abilityCharacterRef.current!=="piocino")){interact=true}},keyup=e=>keys[e.key.toLowerCase()]=false;
  window.addEventListener("keydown",keydown);window.addEventListener("keyup",keyup);
  const resize=()=>{const nextProfile=getAdventureRenderProfile({width:window.innerWidth,devicePixelRatio:window.devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory});setMobile(nextProfile.mobile);const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight);camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setPixelRatio(nextProfile.pixelRatio);sun.shadow.mapSize.set(nextProfile.shadowMapSize,nextProfile.shadowMapSize);renderer.shadowMap.enabled=false;sun.castShadow=false;sun.shadow.needsUpdate=true;renderer.setSize(width,height,false)};
  const resizeObserver=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;resizeObserver?.observe(host);window.addEventListener("resize",resize);resize();
  const onContextLost=event=>{event.preventDefault();running=false;setWorldError("La scheda grafica ha interrotto il contesto 3D. Ricarica il distretto per riprendere la partita.")};
  const onContextRestored=()=>window.location.reload();
  renderer.domElement.addEventListener("webglcontextlost",onContextLost,false);renderer.domElement.addEventListener("webglcontextrestored",onContextRestored,false);
  const animate=t=>{if(!running)return;try{requestAnimationFrame(animate);if(t-lastFrame<1000/renderProfile.maxFps)return;lastFrame=t;const dt=Math.min((t-last)/1000,.04)||0;last=t;markers.forEach((m,i)=>{m.position.y=(m.userData.baseY??2.85)+Math.sin(t*.0025+i)*.18;m.rotation.y+=dt*1.5});underwaterSkyStars.forEach((star)=>{const pulse=.78+.32*(.5+.5*Math.sin(t*.0018+star.userData.phase));star.scale.setScalar(pulse);});underwaterWaterClouds.forEach((cloud)=>{const phase=cloud.userData.phase;cloud.position.y=cloud.userData.baseY+Math.sin(t*.00032+phase)*.48;cloud.rotation.y+=dt*.018;});districtSkyClouds.forEach((cloud)=>{const phase=cloud.userData.phase;cloud.position.y=cloud.userData.baseY+Math.sin(t*.00024+phase)*.34;cloud.rotation.y+=dt*.006;});modelBillboards.forEach(({group,phase,model,homeX,homeY,homeZ,behavior,collider})=>{const seconds=t/1000,cycle=seconds*.8+phase,nearPlayer=Math.hypot(avatar.position.x-homeX,avatar.position.z-homeZ)<5;let ox=0,oz=0,bob=Math.sin(seconds*2.1+phase)*.035,yaw=0,moving=false;switch(behavior){case "fly":bob=.42+Math.sin(seconds*2.7+phase)*.22;ox=Math.sin(cycle*.65)*.85;oz=Math.cos(cycle*.65)*.55;yaw=Math.sin(cycle*.65)*.5;moving=true;break;case "sky-fly":bob=Math.sin(seconds*1.9+phase)*.55;ox=Math.sin(cycle*.32)*3.2;oz=Math.cos(cycle*.32)*2.5;yaw=Math.sin(cycle*.32)*.65;moving=true;break;case "dig":bob=.035+Math.abs(Math.sin(seconds*5+phase))*.12;yaw=Math.sin(seconds*5+phase)*.16;break;case "hop":bob=Math.pow(Math.max(0,Math.sin(seconds*2.8+phase)),1.7)*.48;yaw=Math.sin(cycle)*.16;break;case "stalk":ox=Math.sin(cycle*.8)*.62;oz=Math.cos(cycle*.8)*.42;yaw=Math.sin(cycle*.8)*.65;moving=true;break;case "spin":yaw=seconds*1.35+phase;bob=.08+Math.sin(seconds*3+phase)*.12;break;case "sway":yaw=Math.sin(seconds*1.35+phase)*.34;bob=.06+Math.sin(seconds*1.8+phase)*.07;break;case "patrol":ox=Math.sin(cycle*.55)*1.05;oz=Math.cos(cycle*.55)*.45;yaw=Math.sin(cycle*.55)*.8;moving=true;break;default:ox=Math.sin(cycle*.45)*.38;oz=Math.cos(cycle*.45)*.28;yaw=Math.sin(cycle*.45)*.3;moving=true;}if(nearPlayer){yaw+=Math.sin(seconds*2+phase)*.08;bob+=Math.sin(seconds*5+phase)*.035;}const currentX=homeX+ox,currentZ=homeZ+oz;group.position.set(currentX,behavior==="sky-fly"?(homeY??7)+bob:getGroundHeight(currentX,currentZ)+bob,currentZ);if(collider){collider.x=currentX;collider.z=currentZ;}group.rotation.y=behavior==="fly"||behavior==="sky-fly"?yaw:cameraAngle+yaw;model?.userData?.updateAnimation?.(seconds,moving,behavior)});remoteAvatars.forEach(entry=>{if(entry.targetPosition)entry.group.position.lerp(entry.targetPosition,1-Math.exp(-dt*14));if(entry.model){entry.model.position.y=Math.max(Math.sin(t*(entry.moving?.004:.0018)+entry.phase)*(entry.moving?.055:.025),entry.model.userData?.groundLift||0);entry.model.userData?.updateAnimation?.(t/1000,entry.moving)}});if(characterModelRef.current){const model=characterModelRef.current;const groundOffset=Number.isFinite(model.userData?.groundLift)?model.userData.groundLift:model.position.y;model.position.y=groundOffset+rig.position.y;}
    playerAbilityGlow.visible=["trix","lumen"].includes(abilityCharacterRef.current);
    playerAbilityGlow.position.set(avatar.position.x,avatar.position.y+1.35,avatar.position.z);
    playerAbilityGlow.intensity=1.0+.12*Math.sin(t*.002);
    if(diveTimer>0){diveTimer=Math.max(0,diveTimer-dt);avatar.rotation.x=-.48*(diveTimer/.66);}else avatar.rotation.x=0;
    lanterns.forEach((l,i)=>l.material.color.setHex(Math.sin(t*.003+i)*.05>0?0xffe2a2:0xf7d78a));
   if(t-lastRemoteSync>=(realtimeSync?250:300)){const live=new Set();(remotePlayersRef.current||[]).forEach(p=>{const id=p.id||p.user_id;if(!id)return;live.add(id);let entry=remoteAvatars.get(id);if(!entry){const group=new THREE.Group(),plane=new THREE.Mesh(new THREE.PlaneGeometry(1.35,2.25),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,side:THREE.DoubleSide,depthWrite:false,alphaTest:.08}));plane.position.y=1.15;group.add(plane);scene.add(group);entry={group,plane,img:null,model:null,phase:[...String(id)].reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%628/100,lastX:null,lastZ:null,moving:false};remoteAvatars.set(id,entry)}const nextX=THREE.MathUtils.clamp(Number(p.position?.x)||0,cityMode?-44:-18,cityMode?44:18),nextZ=THREE.MathUtils.clamp(Number(p.position?.z??3),cityMode?-90:ADVENTURE_WORLD_CITY_BOUNDS.minZ,cityMode?36:maxCityZ);entry.moving=entry.lastX!==null&&Math.hypot(nextX-entry.lastX,nextZ-entry.lastZ)>.035;entry.lastX=nextX;entry.lastZ=nextZ;const nextY=THREE.MathUtils.clamp(Number(p.position?.y)||0,0,1000);if(!entry.targetPosition)entry.group.position.set(nextX,nextY,nextZ);entry.targetPosition=new THREE.Vector3(nextX,nextY,nextZ);entry.group.rotation.y=cameraAngle-(Number(p.position?.yaw)||0);if(p.img&&p.img!==entry.img){entry.img=p.img;const loadRemoteArtwork=()=>new THREE.TextureLoader().load(p.img,texture=>{if(remoteAvatars.get(id)!==entry||entry.img!==p.img){texture.dispose();return}texture.colorSpace=THREE.SRGBColorSpace;const model=createSognatoreRiggedModel(THREE,ROSTER.find((character)=>character.id===p.character_id)||{id:p.character_id,nome:p.character_id,img:p.img},{targetHeight:2.05,artworkTexture:texture});if(model){if(entry.model){entry.group.remove(entry.model);disposeAdventureModel(entry.model)}entry.model=model;entry.group.add(model);entry.plane.visible=false}else{entry.plane.material.map?.dispose();entry.plane.material.map=texture;entry.plane.material.needsUpdate=true;entry.plane.visible=true}},undefined,()=>{if(remoteAvatars.get(id)===entry){entry.plane.material.map=null;entry.plane.material.needsUpdate=true;entry.plane.visible=true}});if(isAdventureGLBCharacter(p.character_id)){loadAdventureGLBModel(p.character_id,{targetHeight:2.05}).then(model=>{if(remoteAvatars.get(id)!==entry||entry.img!==p.img){disposeAdventureModel(model);return}if(entry.model){entry.group.remove(entry.model);disposeAdventureModel(entry.model)}entry.model=model;entry.group.add(model);entry.plane.visible=false}).catch(loadRemoteArtwork)}else loadRemoteArtwork()}});for(const [id,entry] of remoteAvatars){if(!live.has(id)){scene.remove(entry.group);entry.plane.material.map?.dispose();entry.plane.geometry.dispose();entry.plane.material.dispose();disposeAdventureModel(entry.model);remoteAvatars.delete(id)}}lastRemoteSync=t}
if(abilityRequested&&!controlsHiddenRef.current){
    abilityRequested=false;
    const active=abilityCharacterRef.current,forwardInput=getCameraRelativeAdventureVector(0,-1,cameraAngle),forward=new THREE.Vector3(forwardInput.x,0,forwardInput.z);
    if(active==="trix"||active==="lumen"){
       abilityFeedbackRef.current?.((active==="trix"?"Trix":"Lumen")+" illumina già l'ambiente con la sua luce.");
     }else if(active==="sanlegno"){
       const target=torchTargets.map((torch)=>({...torch,distance:Math.hypot(avatar.position.x-torch.x,avatar.position.z-torch.z)})).filter((torch)=>torch.distance<5.2).sort((a,b)=>a.distance-b.distance)[0];
       if(target){
         const original=torchTargets.find((torch)=>torch.x===target.x&&torch.z===target.z);
         if(original){
           const wasLit=original.lit;
           original.lit=true;
           original.flames?.forEach((flame)=>{flame.visible=true;flame.scale.set(1.12,wasLit?1.32:1.12,1.12);});
           original.light.color.set("#ff8a36");
           original.light.intensity=Math.min(original.maxIntensity||2.2,Math.max(original.light.intensity+.65,original.baseIntensity||.8));
           original.light.distance=Math.max(original.light.distance,wasLit?13:10);
           abilityFeedbackRef.current?.(wasLit?"Sanlegno ha ravvivato la fiamma!":"Sanlegno ha acceso la torcia!");
           eventRef.current({type:"world-ability",abilityId:"flame-boost",characterId:active});
         }
       }else abilityFeedbackRef.current?.("Avvicinati a una torcia o a un braciere per usare la fiamma di Sanlegno.");
     }else if(active==="cancucc"){
       dashDirection.copy(forward);dashTimer=.58;diveTimer=.66;jumpRequested=true;
       abilityFeedbackRef.current?.("Cancucc scatta come un leprotto e si tuffa in avanti!");
       eventRef.current({type:"world-ability",abilityId:"hare-dive",characterId:active});
     }else if(active==="talpitrippa"){
      const x=avatar.position.x+forward.x*1.25,z=avatar.position.z+forward.z*1.25;
      const hole=new THREE.Mesh(new THREE.CircleGeometry(.72,24),mat("#30261f"));hole.rotation.x=-Math.PI/2;hole.position.set(x,.045,z);scene.add(hole);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(.78,.09,7,24),mat("#79543a"));rim.rotation.x=Math.PI/2;rim.position.set(x,.06,z);scene.add(rim);
      abilityFeedbackRef.current?.("Talpitrippa ha scavato una buca!");
      eventRef.current({type:"world-ability",abilityId:"dig",characterId:active});
    }else if(active==="ripple"){
      const nearWater=fishingSpots.some(spot=>Math.hypot(avatar.position.x-spot.x,avatar.position.z-spot.z)<spot.r);
      if(nearWater){abilityFeedbackRef.current?.("Ripple ha pescato un pesce con il suo uncino!");eventRef.current({type:"fish-caught",characterId:active});}
      else abilityFeedbackRef.current?.("Avvicinati all'acqua per pescare con Ripple.");
    }else if(active==="moci-moci"){
      const wall=climbableSurfaces.map(item=>({...item,distance:Math.hypot(avatar.position.x-item.x,avatar.position.z-item.z)})).filter(item=>item.distance<item.r+1.8).sort((a,b)=>a.distance-b.distance)[0];
      if(wall){climbingWall=wall;climbHeight=Math.max(.2,climbHeight);abilityFeedbackRef.current?.("Moci-Moci si è appiccicato alla parete: tieni W per scalarla!");}
      else abilityFeedbackRef.current?.("Avvicinati a una parete per scalarla con Moci-Moci.");
    }else if(active==="piocino"){
      jumpRequested=true;abilityFeedbackRef.current?.("Piocino prende il volo! Tieni premuto Spazio per svolazzare.");
    }else if(active==="cervio"){
      dashDirection.copy(forward);dashTimer=.48;abilityFeedbackRef.current?.("Cervio · Scatto!");
    }else if(active==="rullino"){
      const onIce=Math.abs(avatar.position.x)<5&&avatar.position.z<-8&&avatar.position.z>-25;
      if(onIce){skateTimer=.8;abilityFeedbackRef.current?.("Rullino · Curva sul ghiaccio!");}
      else{jumpRequested=true;abilityFeedbackRef.current?.("Rullino · Salto pattinato!");}
    }else if(active==="gunvallo"){
      const shot=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),new THREE.MeshStandardMaterial({color:"#ff70b8",emissive:"#d52d86",emissiveIntensity:.7,roughness:.25}));
      shot.position.set(avatar.position.x,1.65,avatar.position.z);shot.castShadow=true;scene.add(shot);
      const dir=new THREE.Vector3(forward.x,.08,forward.z).normalize();candyShots.push({mesh:shot,velocity:dir.multiplyScalar(22),life:2.2});
      abilityFeedbackRef.current?.("Gunvallo spara una caramella! Mira ai bersagli.");
    }else{
      abilityFeedbackRef.current?.("Abilità non disponibile per questo Sognatore.");
    }
  }
  if(climbingWall&&abilityCharacterRef.current==="moci-moci"){
    if(keys.w||keys.arrowup)climbHeight=Math.min(climbingWall.height+.6,climbHeight+3.4*dt);
    else if(keys.s||keys.arrowdown)climbHeight=Math.max(0,climbHeight-3.4*dt);
    else climbHeight=Math.max(0,climbHeight-1.1*dt);
    if(climbHeight<=.01){climbHeight=0;climbingWall=null;}
  }else if(climbingWall){climbHeight=0;climbingWall=null;}
  if(jumpRequested&&jumpHeight<=.001)jumpVelocity=8.2;const piocinoFlying=abilityCharacterRef.current==="piocino"&&keys[" "];jumpRequested=false;if(piocinoFlying){jumpVelocity=0;jumpHeight=THREE.MathUtils.damp(jumpHeight,5,5.5,dt)}else if(jumpHeight>0||jumpVelocity>0){jumpVelocity-=18*dt;jumpHeight+=jumpVelocity*dt;if(jumpHeight<=0){jumpHeight=0;jumpVelocity=0}}avatar.position.y=getGroundHeight(avatar.position.x,avatar.position.z)+jumpHeight+climbHeight;
let rawX=controlsHiddenRef.current?0:move.x+(keys.a||keys.arrowleft?-1:0)+(keys.d||keys.arrowright?1:0),rawZ=controlsHiddenRef.current?0:move.z+(keys.w||keys.arrowup?-1:0)+(keys.s||keys.arrowdown?1:0);if(climbingWall&&abilityCharacterRef.current==="moci-moci"){rawX=0;rawZ=0;}const relativeMove=getCameraRelativeAdventureVector(rawX,rawZ,cameraAngle);let dx=relativeMove.x,dz=relativeMove.z,len=Math.hypot(dx,dz);if(dashTimer>0){dx=dashDirection.x;dz=dashDirection.z;len=1;dashTimer=Math.max(0,dashTimer-dt);}const movingNow=len>.04;if(characterModelRef.current)characterModelRef.current.userData?.updateAnimation?.(t/1000,movingNow||avatar.position.y>.15);if(movingNow){const moveSpeed=(dashTimer>0?14:skateTimer>0?8:abilityCharacterRef.current==="piocino"&&avatar.position.y>1.35?6.5:4.2)*1.25*Math.min(1,len);skateTimer=Math.max(0,skateTimer-dt);const playerColliders=colliders.concat(Array.from(remoteAvatars.values(),entry=>({x:entry.group.position.x,z:entry.group.position.z,r:.62})));const nextPosition=resolveAdventureWorldMovement(avatar.position.x,avatar.position.z,dx*moveSpeed*dt,dz*moveSpeed*dt,playerColliders,{radius:.45,minX:cityMode?(braciombraMode?-80:-44):-18,maxX:cityMode?(braciombraMode?80:44):18,minZ:cityMode?(braciombraMode?-160:ADVENTURE_WORLD_CITY_BOUNDS.minZ):ADVENTURE_WORLD_CITY_BOUNDS.minZ,maxZ:cityMode?(braciombraMode?44:36):maxCityZ});avatar.position.x=nextPosition.x;avatar.position.z=nextPosition.z;avatar.rotation.y=Math.atan2(dx,dz);walk+=dt*9;rig.position.y=Math.max(0,Math.sin(walk)*.07);armL.rotation.x=Math.sin(walk)*.65;armR.rotation.x=-Math.sin(walk)*.65;const zone=avatar.position.z>-13?map.areaA:avatar.position.z<-36?"Radura del Confine":map.areaB;setHint(zone);if(zone!==currentZone){currentZone=zone;locationRef.current(zone);eventRef.current({type:"zone",id:"stage-"+stage+"-"+zone,name:zone,stage:stage})}}else{rig.position.y=Math.max(0,Math.sin(t*.0018)*.025);armL.rotation.x=armR.rotation.x=0}avatar.position.y=getGroundHeight(avatar.position.x,avatar.position.z)+jumpHeight+climbHeight;const movedVertically=Math.abs(avatar.position.y-lastPositionSyncY)>.12;if(((movingNow||movedVertically)&&t-lastPositionSync>=(realtimeSync?250:500))||(!movingNow&&wasMoving)){positionCallbackRef.current?.({x:avatar.position.x,y:avatar.position.y,z:avatar.position.z,yaw:avatar.rotation.y});lastPositionSync=t;lastPositionSyncY=avatar.position.y}wasMoving=movingNow;
   for(let i=candyShots.length-1;i>=0;i--){
    const shot=candyShots[i];shot.mesh.position.addScaledVector(shot.velocity,dt);shot.life-=dt;
    const target=arabniteJarTargets.find(item=>item.active&&Math.hypot(shot.mesh.position.x-item.x,shot.mesh.position.z-item.z)<1.35&&shot.mesh.position.y<3.2);
    if(target){
      target.active=false;target.group.visible=false;
      eventRef.current({type:"arabnite-jar",cityId:"arabnite",cycleIndex:target.cycleIndex,jarSlot:target.jarSlot});
      abilityFeedbackRef.current?.("Barattolo colpito! +1 moneta.");
      shot.life=0;
    }
    if(shot.life<=0){shot.mesh.parent?.remove(shot.mesh);shot.mesh.geometry.dispose();shot.mesh.material.dispose();candyShots.splice(i,1);}
   }
   const nearby=interactables.filter(o=>!o.group||o.group.visible).map(o=>({...o,distance:Math.hypot(avatar.position.x-o.position.x,avatar.position.z-o.position.z)})).filter(o=>o.type!=="house"||(o.distance<1.8&&avatar.position.z>o.house.y+2.35&&Math.abs(avatar.position.x-o.house.x)<1.2)).sort((a,b)=>a.distance-b.distance).find(o=>o.distance<(o.type==="house"?1.8:4.2))||null;const nextNearby=controlsHiddenRef.current?null:nearby;if(nearbyInteractableRef.current?.id!==nextNearby?.id){nearbyInteractableRef.current=nextNearby;setNearbyInteractable(nextNearby?{id:nextNearby.id,name:nextNearby.name}:null)}
   if(controlsHiddenRef.current){interact=false}else if(interact){interact=false;if(nearby){if(!["arabnite-pack","arabnite-album","resident-quest","resident-resource","torso-graffiti","district-portal"].includes(nearby.type)){setDialogTitle(nearby.name);setDialog(nearby.dialogue);}if(nearby.type==="arabnite-pack"&&nearby.group)nearby.group.visible=false;eventRef.current({type:nearby.type,id:nearby.id,name:nearby.name,stage:stage,targetStage:nearby.targetStage,targetCityId:nearby.targetCityId,zone:currentZone,cityId:nearby.cityId,city:nearby.city,faction:nearby.faction,traveler:nearby.traveler,title:nearby.title,lore:nearby.lore,district:nearby.district,color:nearby.color,team:nearby.team,dungeonBossId:nearby.dungeonBossId,rosterId:nearby.rosterId,recruitable:nearby.recruitable,house:nearby.house,pickupId:nearby.pickupId,nodeId:nearby.nodeId,material:nearby.material,zoneId:nearby.zoneId,zoneName:nearby.zoneName})}else{setHint("Avvicinati e seleziona INTERAGISCI.")}}
   characterPlane.position.y=1.15+rig.position.y;characterPlane.rotation.y=cameraAngle-avatar.rotation.y;const cameraDistance=7.5,cameraOffset=getAdventureCameraOffset(cameraAngle,cameraPitch,cameraDistance);camera.position.lerp(new THREE.Vector3(avatar.position.x+cameraOffset.x,avatar.position.y+1+cameraOffset.y,avatar.position.z+cameraOffset.z),.16);camera.lookAt(avatar.position.x,avatar.position.y+1,avatar.position.z-1);renderer.render(scene,camera)}catch(error){running=false;console.error("[Sognatori Avventura 3D] Frame interrotto:",error);setWorldError(error?.message||"Errore durante il rendering del mondo 3D.");}};
  setHint(map.areaA);setDialog("");locationRef.current(map.areaA);eventRef.current({type:"zone",id:"stage-"+stage+"-"+map.areaA,name:map.areaA,stage:stage});requestAnimationFrame(animate);const setMove=(x,z)=>move={x,z};host.__setMove=setMove;host.__setCamera=(deltaYaw,deltaPitch=0)=>{cameraAngle=(cameraAngle+deltaYaw)%(Math.PI*2);cameraPitch=clampAdventureCameraPitch(cameraPitch+deltaPitch)};host.__interact=()=>{if(!controlsHiddenRef.current)interact=true};host.__useAbility=()=>{if(!controlsHiddenRef.current)abilityRequested=true};host.__pressFlight=()=>{if(abilityCharacterRef.current==="piocino"&&!controlsHiddenRef.current){jumpRequested=true;keys[" "]=true;abilityFeedbackRef.current?.("Piocino prende il volo!");}};host.__releaseFlight=()=>{keys[" "]=false};
  return()=>{running=false;resizeObserver?.disconnect();window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);window.removeEventListener("resize",resize);renderer.domElement.removeEventListener("webglcontextlost",onContextLost,false);renderer.domElement.removeEventListener("webglcontextrestored",onContextRestored,false);if(host.__setMove)delete host.__setMove;if(host.__setCamera)delete host.__setCamera;if(host.__interact)delete host.__interact;if(host.__pressFlight)delete host.__pressFlight;if(host.__releaseFlight)delete host.__releaseFlight;if(host.__useAbility)delete host.__useAbility;remoteAvatars.forEach(entry=>{scene.remove(entry.group);entry.plane.material.map?.dispose();entry.plane.geometry.dispose();entry.plane.material.dispose();disposeAdventureModel(entry.model)});remoteAvatars.clear();(o=>{o.geometry?.dispose();if(o.material?.map)o.material.map.dispose();if(o.material?.dispose)o.material.dispose()});renderer.dispose();characterPlane.geometry.dispose();characterPlane.material.dispose();if(characterPlaneRef.current===characterPlane)characterPlaneRef.current=null;if(characterRigRef.current===rig)characterRigRef.current=null;if(characterModelRef.current){characterModelRef.current=null;}if(renderer.domElement.parentNode===host)host.removeChild(renderer.domElement)};
 } catch(error) {
  console.error("[Sognatori Avventura 3D] Inizializzazione fallita:",error);
  setWorldError(error?.message||"Il dispositivo non è riuscito ad avviare il mondo 3D.");
  return undefined;
 }
 },[cityId,stage,restoreKey,realtimeSync,worldAbilityCharacterId]);
 
 
 useEffect(()=>{
  const plane=characterPlaneRef.current,rig=characterRigRef.current;
  if(!plane||!rig)return;
  plane.visible=false;rig.visible=true;
  if(!avatarCharacter?.img)return;
  let cancelled=false,sognatoreModel=null;
  const loadArtworkFallback=()=>{
    const loader=new THREE.TextureLoader();
    loader.load(avatarCharacter.img,(texture)=>{
      if(cancelled){texture.dispose();return;}
      texture.colorSpace=THREE.SRGBColorSpace;
      const image=texture.image;
      sognatoreModel=createSognatoreRiggedModel(THREE,avatarCharacter,{targetHeight:2.15,artworkTexture:texture});
      if(sognatoreModel){plane.parent.add(sognatoreModel);characterModelRef.current=sognatoreModel;plane.visible=false;}else{const ratio=image?.width&&image?.height?image.width/image.height:.65;plane.scale.set(2.25*ratio,2.25,1);plane.material.map=texture;plane.material.needsUpdate=true;plane.visible=true;}
      rig.visible=false;characterTextureRef.current=texture;
    },undefined,()=>{if(!cancelled){plane.visible=false;rig.visible=true;}});
  };
  if(isAdventureGLBCharacter(avatarCharacter.id)){
    loadAdventureGLBModel(avatarCharacter.id,{targetHeight:2.15}).then((model)=>{
      if(cancelled){disposeAdventureModel(model);return;}
      sognatoreModel=model;plane.parent.add(model);characterModelRef.current=model;plane.visible=false;rig.visible=false;
    }).catch(()=>{if(!cancelled)loadArtworkFallback();});
  }else loadArtworkFallback();
  return ()=>{
    cancelled=true;
    if(characterTextureRef.current){characterTextureRef.current.dispose();characterTextureRef.current=null;}
    if(sognatoreModel){disposeAdventureModel(sognatoreModel);sognatoreModel.parent?.remove(sognatoreModel);if(characterModelRef.current===sognatoreModel)characterModelRef.current=null;sognatoreModel=null;}
    if(plane.material.map){plane.material.map=null;plane.material.needsUpdate=true;}
    plane.visible=false;rig.visible=true;
  };
 },[avatarCharacter?.img,stage,restoreKey]);
 const control=(x,z)=>mount.current?.__setMove?.(x,z);
 const joystickMove=ev=>{const r=ev.currentTarget.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=ev.clientX-cx,dy=ev.clientY-cy,max=r.width*.34,len=Math.hypot(dx,dy),scale=len>max?max/len:1,sx=dx*scale,sy=dy*scale;setJoystick({x:sx,y:sy});const input=getAdventureJoystickInput(dx,dy,max);control(input.x,input.z)};
 const joystickEnd=()=>{control(0,0);setJoystick({x:0,y:0})};
 const camDrag=useRef({x:0,y:0,startX:0,startY:0,moved:false,active:false});
 useEffect(()=>{if(controlsHidden){control(0,0);camDrag.current.active=false;setJoystick({x:0,y:0})}},[controlsHidden]);
 const camStart=ev=>{if(controlsHidden||(ev.button!==0&&ev.pointerType!=="touch")||ev.target.closest?.("[data-camera-ignore]"))return;camDrag.current={x:ev.clientX,y:ev.clientY,startX:ev.clientX,startY:ev.clientY,moved:false,active:true};ev.currentTarget.setPointerCapture?.(ev.pointerId)};
 const camMove=ev=>{if(!controlsHidden&&camDrag.current.active){const delta=getAdventureCameraDragDelta(camDrag.current,ev);camDrag.current.x=ev.clientX;camDrag.current.y=ev.clientY;if(isAdventureCameraDrag(camDrag.current,ev))camDrag.current.moved=true;mount.current?.__setCamera?.(delta.yaw,delta.pitch)}};
 const camEnd=()=>{camDrag.current.active=false};
 const camCancel=()=>{camDrag.current.active=false};
 const activeWorldAbility=getAdventureWorldAbility(worldAbilityCharacterId);
 if(worldError)return <div role="alert" style={{position:"absolute",inset:0,display:"grid",placeItems:"center",padding:24,background:"#101713",color:"#fff4df",zIndex:100}}><section style={{width:"min(100%,460px)",padding:24,borderRadius:18,border:"1px solid #d6b77a88",background:"#192720",textAlign:"center"}}><div style={{fontSize:34}}>✦</div><h2 style={{color:"#f2cb83",fontSize:22,fontWeight:900}}>Avventura 3D non avviata</h2><p style={{lineHeight:1.6,color:"#d8dfce"}}>Il mondo non è riuscito a inizializzarsi su questo dispositivo. Riprova a caricare il distretto.</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontSize:11,color:"#ffcfb8",textAlign:"left"}}>{worldError}</pre><button type="button" onClick={()=>{setWorldError("");window.location.reload()}} style={{marginTop:10,padding:"12px 18px",border:0,borderRadius:10,background:"#e0c17a",fontWeight:900}}>RIPROVA</button></section></div>;
 const size=mobile?72:116;
 const padStyle={background:"#14251dcc",color:"#fff",border:"1px solid #ffffff55",borderRadius:"50%",backdropFilter:"blur(6px)",touchAction:"none",pointerEvents:"auto",width:size,height:size,position:"relative",userSelect:"none",display:"grid",placeItems:"center"};
 return <div className="adventure-world-touch" onPointerDown={camStart} onPointerMove={camMove} onPointerUp={camEnd} onPointerCancel={camCancel} style={{position:"relative",width:"100%",height:"100%",minHeight:0,borderRadius:0,overflow:"hidden",border:0,boxShadow:"none",touchAction:"none"}}><style>{`\n .adventure-world-touch .world-dialog { position:absolute; top:28%; left:10%; right:10%; max-height:44dvh; overflow-y:auto; overscroll-behavior:contain; }\n .adventure-world-touch .world-touch-controls { position:absolute; bottom:105px; left:12px; right:12px; display:flex; justify-content:space-between; align-items:end; z-index:45; pointer-events:none; gap:4px; }\n @media(max-width:640px){ .adventure-world-touch .world-dialog { top:auto !important; bottom:calc(27% + env(safe-area-inset-bottom)); left:5%; right:5%; max-height:34dvh; padding:12px !important; border-radius:14px; font-size:14px; } .adventure-world-touch .world-dialog p { line-height:1.45; margin:7px 0 !important; } .adventure-world-touch .world-dialog button { min-height:40px; padding:8px 14px !important; } .adventure-world-touch .world-touch-controls { bottom:calc(112px + env(safe-area-inset-bottom)); left:10px; right:10px; gap:8px; } .adventure-world-touch .world-touch-controls > div:first-child { flex:0 0 72px; } .adventure-world-touch .world-touch-controls > div:last-child { gap:5px !important; flex-wrap:wrap; justify-content:flex-end; max-width:calc(100vw - 110px); } .adventure-world-touch .world-touch-controls button { min-height:44px; padding:10px 9px !important; border-radius:12px !important; font-size:10px !important; max-width:42vw; white-space:nowrap; } }\n `}</style><div ref={mount} style={{width:"100%",height:"100%"}}/>{dialog&&<div data-camera-ignore className="world-dialog" style={{position:"absolute",top:"28%",left:"10%",right:"10%",background:"#17241fee",color:"#f5e6c5",padding:18,border:"1px solid #d6b77a",borderRadius:16,boxShadow:"0 10px 30px #0008"}}><b>{dialogTitle||"Sognatore"}</b><p style={{margin:"10px 0"}}>{dialog}</p><button data-camera-ignore onPointerDown={ev=>ev.stopPropagation()} onClick={()=>setDialog("")} style={{border:0,borderRadius:10,padding:"8px 14px",background:"#e0c17a",fontWeight:900}}>Continua</button></div>}<div className="world-touch-controls" style={{position:"absolute",bottom:mobile?112:90,left:12,right:12,display:controlsHidden?"none":"flex",justifyContent:"space-between",alignItems:"end",zIndex:45,pointerEvents:"none",gap:6}}><div data-camera-ignore onPointerDown={ev=>{ev.stopPropagation();ev.currentTarget.setPointerCapture?.(ev.pointerId);joystickMove(ev)}} onPointerMove={ev=>{ev.stopPropagation();joystickMove(ev)}} onPointerUp={ev=>{ev.stopPropagation();joystickEnd()}} onPointerCancel={ev=>{ev.stopPropagation();joystickEnd()}} style={{pointerEvents:"auto",...padStyle}}><div style={{position:"absolute",width:36,height:36,borderRadius:"50%",background:"#d6b77a",border:"2px solid #ffffff99",boxShadow:"0 3px 10px #0008",left:"50%",top:"50%",marginLeft:joystick.x,marginTop:joystick.y}}/><small style={{position:"absolute",bottom:8,fontSize:10,letterSpacing:1}}>MOVE</small></div><div style={{display:"flex",gap:8,pointerEvents:"auto"}}>{nearbyInteractable&&<button data-camera-ignore onPointerDown={ev=>ev.stopPropagation()} onClick={()=>mount.current?.__interact?.()} style={{border:0,borderRadius:14,padding:mobile?"12px 14px":"16px 20px",background:"#e0c17a",color:"#14211c",fontWeight:950,pointerEvents:"auto",fontSize:mobile?12:15,boxShadow:"0 3px 12px #0006"}}>INTERAGISCI</button>}{activeWorldAbility&&!activeWorldAbility.passive&&<button data-camera-ignore onPointerDown={ev=>ev.stopPropagation()} onClick={()=>mount.current?.__useAbility?.()} style={{border:0,borderRadius:14,padding:mobile?"12px 10px":"16px 20px",background:"#b6d8b4",color:"#14211c",fontWeight:950,pointerEvents:"auto",fontSize:mobile?12:16}}>{activeWorldAbility.icon} · {activeWorldAbility.label}</button>}{activeWorldAbility?.passive&&<div data-camera-ignore style={{borderRadius:12,padding:mobile?"10px 9px":"13px 15px",background:"#d9f2ffdd",color:"#14211c",fontWeight:950,pointerEvents:"none",fontSize:mobile?10:13}}>✨ LUCE ATTIVA</div>}{worldAbilityCharacterId==="piocino"&&<button data-camera-ignore onPointerDown={ev=>{ev.stopPropagation();ev.currentTarget.setPointerCapture?.(ev.pointerId);mount.current?.__pressFlight?.()}} onPointerUp={ev=>{ev.stopPropagation();mount.current?.__releaseFlight?.()}} onPointerCancel={ev=>{ev.stopPropagation();mount.current?.__releaseFlight?.()}} onContextMenu={ev=>ev.preventDefault()} style={{border:0,borderRadius:14,padding:mobile?"12px 10px":"16px 20px",background:"#9bd8e5",color:"#14211c",fontWeight:950,pointerEvents:"auto",fontSize:mobile?12:16,touchAction:"none"}}>TIENI · VOLA</button>}</div></div></div>
}
