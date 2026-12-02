import React,{useEffect,useRef,useState} from "react";
import * as THREE from "three";
import { createLumequietoScenery } from "@/lib/lumequietoScenery";

const MAPS=[
 {name:"Piazza delle Lanterne",areaA:"Piazza",areaB:"Sentiero delle Lanterne",sky:"#91bde0",fog:"#91bde0",ground:"#5d914d",path:"#c7a779"},
 {name:"Bosco dei Sussurri",areaA:"Bosco",areaB:"Radura dei Sussurri",sky:"#86b5a0",fog:"#86b5a0",ground:"#345e3b",path:"#b79a70"},
 {name:"Archivio Sommerso",areaA:"Archivio",areaB:"Sala delle Rune",sky:"#607d9f",fog:"#607d9f",ground:"#455c70",path:"#c0b9a5"},
 {name:"Sala del Sigillo",areaA:"Sala del Sigillo",areaB:"Cerchio Vivente",sky:"#514578",fog:"#514578",ground:"#302746",path:"#9382b6"}
];
export default function Lumequieto3D({stage=0,restorePosition={x:0,z:3},restoreKey=0,avatarCharacter=null,controlsHidden=false,realtimeSync=false,worldAbilityCharacterId=null,onWorldAbilityFeedback=()=>{},onPositionChange=()=>{},onLocationChange=()=>{},onAdventureEvent=()=>{},remotePlayers=[]}){
 const mount=useRef(null),eventRef=useRef(onAdventureEvent),locationRef=useRef(onLocationChange),positionCallbackRef=useRef(onPositionChange),restorePositionRef=useRef(restorePosition),stageRef=useRef(stage),remotePlayersRef=useRef(remotePlayers),controlsHiddenRef=useRef(controlsHidden),abilityCharacterRef=useRef(worldAbilityCharacterId),abilityFeedbackRef=useRef(onWorldAbilityFeedback);
 const characterPlaneRef=useRef(null),characterRigRef=useRef(null),characterTextureRef=useRef(null);
 const [hint,setHint]=useState("Esplora la mappa"),[dialog,setDialog]=useState(""),[dialogTitle,setDialogTitle]=useState(""),[mobile,setMobile]=useState(false),[joystick,setJoystick]=useState({x:0,y:0});
 useEffect(()=>{eventRef.current=onAdventureEvent;locationRef.current=onLocationChange;positionCallbackRef.current=onPositionChange;restorePositionRef.current=restorePosition;stageRef.current=stage;remotePlayersRef.current=remotePlayers;controlsHiddenRef.current=controlsHidden;abilityCharacterRef.current=worldAbilityCharacterId;abilityFeedbackRef.current=onWorldAbilityFeedback},[onAdventureEvent,onLocationChange,onPositionChange,restorePosition,stage,remotePlayers,controlsHidden,worldAbilityCharacterId,onWorldAbilityFeedback]);
 useEffect(()=>{
  const host=mount.current;if(!host)return;
  const map=MAPS[Math.max(0,Math.min(3,stage))];
  const scene=new THREE.Scene();scene.background=new THREE.Color(map.sky);scene.fog=new THREE.Fog(map.fog,42,128);
  const camera=new THREE.PerspectiveCamera(58,host.clientWidth/host.clientHeight,.1,120);
  const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio,window.innerWidth<720?1.35:1.8));renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight("#e6f4ff","#38583b",1.85));
  const sun=new THREE.DirectionalLight(stage===3?"#e2d4ff":"#fff0d6",2.65);sun.position.set(-12,20,8);sun.castShadow=true;sun.shadow.mapSize.set(window.innerWidth<720?768:2048,window.innerWidth<720?768:2048);sun.shadow.camera.left=-28;sun.shadow.camera.right=28;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-30;sun.shadow.bias=-.00035;scene.add(sun);
  const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85}),groundMat=mat(map.ground),pathMat=mat(map.path);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),groundMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const path=new THREE.Mesh(new THREE.PlaneGeometry(stage===3?28:7,58),pathMat);path.rotation.x=-Math.PI/2;path.position.set(0,.025,-15);scene.add(path);
  const trunk=mat("#765036"),leaf=mat(stage===3?"#4b456c":"#42834b"),leaf2=mat(stage===3?"#6d5b91":"#6ca45c"),stone=mat(stage===3?"#776a9e":"#9a9885"),roof=mat("#8b5540");
  const colliders=[],lanterns=[],interactables=[],markers=[],remoteAvatars=new Map();
  function tree(x,z,s=1){
   const t=new THREE.Mesh(new THREE.CylinderGeometry(.16*s,.3*s,1.65*s,9),trunk);t.position.set(x,.82*s,z);t.castShadow=true;scene.add(t);
   const branch=new THREE.Mesh(new THREE.CylinderGeometry(.07*s,.1*s,.8*s,7),trunk);branch.position.set(x+.28*s,1.35*s,z);branch.rotation.z=-.55;scene.add(branch);
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5,cluster=new THREE.Mesh(new THREE.IcosahedronGeometry((.72+(i%2)*.12)*s,1),i%2?leaf:leaf2);cluster.position.set(x+Math.cos(a)*.48*s,(1.75+(i%3)*.35)*s,z+Math.sin(a)*.42*s);cluster.scale.y=1.12;cluster.castShadow=true;scene.add(cluster)}
   const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.78*s,1),leaf2);crown.position.set(x,2.55*s,z);crown.castShadow=true;scene.add(crown);
   colliders.push({x,z,r:1.05*s});
  }
  function building(x,z){
   const wall=mat("#e7d6b3"),trim=mat("#a9784b"),wood=mat("#60432e"),glass=new THREE.MeshStandardMaterial({color:"#f8d994",emissive:"#d68d3e",emissiveIntensity:.42,roughness:.35});
   const foundation=new THREE.Mesh(new THREE.BoxGeometry(4.35,.42,4.35),stone);foundation.position.set(x,.22,z);scene.add(foundation);
   const b=new THREE.Mesh(new THREE.BoxGeometry(4,3,4),wall);b.position.set(x,1.72,z);b.castShadow=true;b.receiveShadow=true;scene.add(b);
   const r=new THREE.Mesh(new THREE.ConeGeometry(3.15,1.95,4),roof);r.rotation.y=Math.PI/4;r.position.set(x,4.15,z);r.castShadow=true;scene.add(r);
   const eave=new THREE.Mesh(new THREE.BoxGeometry(4.65,.18,4.65),trim);eave.position.set(x,3.18,z);scene.add(eave);
   const door=new THREE.Mesh(new THREE.BoxGeometry(.88,1.72,.14),wood);door.position.set(x,.98,z+2.06);scene.add(door);
   const doorFrame=new THREE.Mesh(new THREE.BoxGeometry(1.12,1.94,.1),trim);doorFrame.position.set(x,.98,z+2.12);scene.add(doorFrame);doorFrame.position.z=z+2.02;door.position.z=z+2.1;
   for(const wx of [x-1.22,x+1.22]){const frame=new THREE.Mesh(new THREE.BoxGeometry(.82,1.05,.14),trim);frame.position.set(wx,1.95,z+2.08);scene.add(frame);const pane=new THREE.Mesh(new THREE.BoxGeometry(.62,.82,.08),glass);pane.position.set(wx,1.95,z+2.17);scene.add(pane);for(const side of [-1,1]){const shutter=new THREE.Mesh(new THREE.BoxGeometry(.18,.95,.12),wood);shutter.position.set(wx+side*.52,1.95,z+2.12);scene.add(shutter)}}
   const chimney=new THREE.Mesh(new THREE.BoxGeometry(.55,1.35,.6),trim);chimney.position.set(x+1.15,4.1,z-.65);scene.add(chimney);
   colliders.push({x,z,r:2.8});
  }
  function addNpc(id,name,x,z,bodyColor,hatColor,dialogue){
   const npc=new THREE.Group(),skin=mat("#f0cda6"),outfit=mat(bodyColor),hatMat=mat(hatColor),dark=mat("#49382f"),gold=mat("#e9c477");
   const robe=new THREE.Mesh(new THREE.CapsuleGeometry(.39,.76,5,10),outfit);robe.position.y=1;robe.castShadow=true;
   const head=new THREE.Mesh(new THREE.SphereGeometry(.31,16,14),skin);head.position.y=1.82;head.castShadow=true;
   const brim=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.1,12),hatMat);brim.position.y=2.08;
   const hat=new THREE.Mesh(new THREE.ConeGeometry(.34,.62,10),hatMat);hat.position.y=2.42;
   const belt=new THREE.Mesh(new THREE.TorusGeometry(.34,.045,6,24),gold);belt.rotation.x=Math.PI/2;belt.position.y=.78;
   const eyeL=new THREE.Mesh(new THREE.SphereGeometry(.035,8,8),dark),eyeR=eyeL.clone();eyeL.position.set(-.105,1.86,.27);eyeR.position.set(.105,1.86,.27);
   npc.add(robe,head,brim,hat,belt,eyeL,eyeR);npc.position.set(x,0,z);scene.add(npc);
   const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.2),new THREE.MeshBasicMaterial({color:"#ffe19a"}));marker.position.set(x,3.15,z);marker.userData.baseY=3.15;scene.add(marker);markers.push(marker);
   const glow=new THREE.PointLight("#e9c477",.85,6);glow.position.set(x,1.8,z);scene.add(glow);
   interactables.push({type:"npc",id,name,dialogue,position:npc.position});colliders.push({x,z,r:.72});
  }
  function addChest(id,name,x,z,dialogue){
   const chest=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(1.2,.68,.86),mat("#80502f")),lid=new THREE.Mesh(new THREE.BoxGeometry(1.2,.34,.9),mat("#b77c43")),bands=mat("#e7c77f");
   body.position.y=.42;lid.position.y=.86;lid.castShadow=true;body.castShadow=true;
   const band=new THREE.Mesh(new THREE.BoxGeometry(.14,.95,.92),bands);band.position.set(0,.63,0);chest.add(body,lid,band);
   const lock=new THREE.Mesh(new THREE.BoxGeometry(.22,.26,.08),mat("#f0d48b"));lock.position.set(0,.65,.48);chest.add(lock);
   chest.position.set(x,0,z);scene.add(chest);
   const m=new THREE.Mesh(new THREE.OctahedronGeometry(.2),new THREE.MeshBasicMaterial({color:"#a8f0bd"}));m.position.set(x,1.55,z);m.userData.baseY=1.55;scene.add(m);markers.push(m);
   interactables.push({type:"treasure",id,name,dialogue,position:chest.position});colliders.push({x,z,r:.78});
  }
  function addGate(x,z){
   for(const px of [x-3.2,x+3.2]){const base=new THREE.Mesh(new THREE.CylinderGeometry(.72,.82,.38,10),stone);base.position.set(px,.2,z);scene.add(base);const c=new THREE.Mesh(new THREE.CylinderGeometry(.42,.58,4.1,12),stone);c.position.set(px,2.35,z);c.castShadow=true;scene.add(c);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.22,12),roof);cap.position.set(px,4.42,z);scene.add(cap);colliders.push({x:px,z,r:1})}
   const lintel=new THREE.Mesh(new THREE.BoxGeometry(7.5,.85,.95),stone);lintel.position.set(x,4.2,z);lintel.castShadow=true;scene.add(lintel);
   const inner=new THREE.Mesh(new THREE.TorusGeometry(2.15,.18,14,56),new THREE.MeshStandardMaterial({color:stage===3?"#d7aaff":"#8fe7d2",emissive:stage===3?"#a45ce8":"#43cba8",emissiveIntensity:1.15,roughness:.25}));inner.position.set(x,2.6,z);scene.add(inner);
   const rune=new THREE.Mesh(new THREE.TorusGeometry(1.72,.045,8,48),new THREE.MeshBasicMaterial({color:"#fff0c6"}));rune.position.set(x,2.6,z+.04);scene.add(rune);
   const portalLight=new THREE.PointLight(stage===3?"#bd91ff":"#7cebd2",2.2,12);portalLight.position.set(x,2.7,z);scene.add(portalLight);
   interactables.push({type:"portal",id:"runeGate-"+stage,name:"Porta delle Rune",dialogue:"Le rune vibrano. Il sigillo risponde agli indizi raccolti dalla squadra.",position:new THREE.Vector3(x,0,z)});
  }
  function addGroundDetails(){
   const density=window.innerWidth<720?.45:1;
   const scenery=createLumequietoScenery(stage,{density});
   const dummy=new THREE.Object3D();
   const grassGeometry=new THREE.ConeGeometry(.085,.38,4);
   const grassColors=["#83aa63","#a1bd70","#6c9655"];
   for(let tint=0;tint<grassColors.length;tint++){
    const items=scenery.grass.filter(item=>item.tint===tint);
    if(!items.length)continue;
    const mesh=new THREE.InstancedMesh(grassGeometry,mat(grassColors[tint]),items.length);
    items.forEach((item,index)=>{
     dummy.position.set(item.x,.19*item.scale,item.z);
     dummy.rotation.set(0,item.rotation,0);
     dummy.scale.set(item.scale*.82,item.scale,item.scale*.82);
     dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=false;scene.add(mesh);
   }
   if(scenery.flowers.length){
    const stems=new THREE.InstancedMesh(new THREE.CylinderGeometry(.016,.024,.22,5),mat("#4d8c4c"),scenery.flowers.length);
    const heads=new THREE.InstancedMesh(new THREE.SphereGeometry(.078,8,7),new THREE.MeshStandardMaterial({color:"#ffffff",roughness:.68}),scenery.flowers.length);
    scenery.flowers.forEach((item,index)=>{
     dummy.position.set(item.x,.11*item.scale,item.z);dummy.rotation.set(0,item.rotation,0);dummy.scale.set(item.scale,item.scale,item.scale);dummy.updateMatrix();stems.setMatrixAt(index,dummy.matrix);
     dummy.position.set(item.x,.245*item.scale,item.z);dummy.scale.set(item.scale,item.scale*.9,item.scale);dummy.updateMatrix();heads.setMatrixAt(index,dummy.matrix);heads.setColorAt(index,new THREE.Color(item.color));
    });
    stems.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;if(heads.instanceColor)heads.instanceColor.needsUpdate=true;
    scene.add(stems,heads);
   }
   if(scenery.stones.length){
    const stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.22,0),mat("#a69b85"),scenery.stones.length);
    scenery.stones.forEach((item,index)=>{
     dummy.position.set(item.x,.12*item.scale,item.z);dummy.rotation.set(item.rotation*.18,item.rotation,item.rotation*.12);
     dummy.scale.set(item.scale*1.3,item.scale*.72,item.scale);dummy.updateMatrix();stones.setMatrixAt(index,dummy.matrix);
    });
    stones.instanceMatrix.needsUpdate=true;stones.castShadow=false;stones.receiveShadow=true;scene.add(stones);
   }
  }
  if(stage===0){
   for(let i=0;i<10;i++){
    const x=(i%2?-1:1)*(5.5+(i%3)*1.1),z=-4-i*3.2;
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.2,.26,.22,8),stone);base.position.set(x,.11,z);scene.add(base);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.08,.11,2.2,8),trunk);post.position.set(x,1.2,z);post.castShadow=true;scene.add(post);colliders.push({x,z,r:.35});
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.24,14,12),new THREE.MeshStandardMaterial({color:"#ffe3a2",emissive:"#f6a83c",emissiveIntensity:1.4,roughness:.2}));lamp.position.set(x,2.32,z);scene.add(lamp);lanterns.push(lamp);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,6,20),new THREE.MeshBasicMaterial({color:"#f6d58e"}));halo.position.set(x,2.32,z);halo.rotation.x=Math.PI/2;scene.add(halo);
    const light=new THREE.PointLight("#ffc96f",.85,7);light.position.set(x,2.25,z);scene.add(light);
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
  if(stage===1){for(let i=0;i<64;i++){const x=((i*17)%49)-24,z=-((i*13)%52)-2;if(Math.abs(x)>4.2&&!(Math.abs(x-7)<3&&Math.abs(z+15)<4))tree(x,z,.75+((i%5)*.12))}const stream=new THREE.Mesh(new THREE.PlaneGeometry(4,48),mat("#579ab6"));stream.rotation.x=-Math.PI/2;stream.position.set(7,.04,-20);scene.add(stream);colliders.push({type:"rect",x:7,z:-5.5,hw:2,hd:7.5},{type:"rect",x:7,z:-28,hw:2,hd:11});const bridge=new THREE.Mesh(new THREE.BoxGeometry(5,.35,4),mat("#9b704a"));bridge.position.set(7,.25,-15);scene.add(bridge);for(let i=0;i<8;i++){const x=(i%2?9:5),z=-9-i*3;if(Math.abs(x-7)<3&&Math.abs(z+15)<3)continue;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.45+(i%3)*.16,0),stone);rock.position.set(x,.3,z);scene.add(rock);colliders.push({x,z,r:.6})}addNpc("cartographer","Cartografa del Bosco",-3,-17,"#719a65","#8b5540","Le lanterne segnano il sentiero. Il sigillo si trova oltre le rovine.");addChest("forestChest","Scrigno del Bosco",10,-21,"Uno scrigno nascosto: una pozione e monete attendono chi lo trova.");addGate(0,-32)}
  if(stage===2){const tiles=mat("#8795a6");for(let i=0;i<8;i++){const slab=new THREE.Mesh(new THREE.BoxGeometry(8,.3,8),tiles);slab.position.set((i%2?4:-4),.05,-4-i*5);scene.add(slab)}for(let i=0;i<16;i++){const x=(i%2?1:-1)*(5+(i%4)),z=-5-i*2.1;const p=new THREE.Mesh(new THREE.CylinderGeometry(.4,.65,4.2,10),stone);p.position.set(x,2,z);p.castShadow=true;scene.add(p);colliders.push({x,z,r:.9})}addNpc("archivist","Archivista delle Rune",3,-12,"#8796b6","#473f70","Tre rune rispondono al sigillo. Non confondere il potere con la sua custodia.");addChest("archiveCache","Cassa dell'Archivio",-8,-20,"Una cassa sigillata tra le rovine.");addGate(0,-32)}
  if(stage===3){const arena=new THREE.Mesh(new THREE.CircleGeometry(15,48),mat("#40395f"));arena.rotation.x=-Math.PI/2;arena.position.y=.06;scene.add(arena);for(let r=4;r<=12;r+=4){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.16,12,64),new THREE.MeshBasicMaterial({color:r===4?"#f1b4ff":"#a99bff"}));ring.rotation.x=Math.PI/2;ring.position.y=.35;scene.add(ring)}for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*12,z=Math.sin(a)*12;const p=new THREE.Mesh(new THREE.CylinderGeometry(.55,.8,4,8),stone);p.position.set(x,2,z);scene.add(p);colliders.push({x,z,r:1.1})}addNpc("sealWatcher","Custode del Sigillo",0,-13,"#6f5d9d","#b7a5e8","Il Sigillo Vivente è l'ultima prova. La vostra squadra deve agire insieme.");addGate(0,-32)}
  addGroundDetails();
  const avatar=new THREE.Group(),rig=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.85,4,8),mat("#3477a5"));body.position.y=1.1;body.castShadow=true;rig.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.34,12,10),mat("#e9c29b"));head.position.y=1.95;head.castShadow=true;rig.add(head);const cap=new THREE.Mesh(new THREE.ConeGeometry(.42,.55,8),mat("#6dbd72"));cap.position.y=2.28;cap.rotation.z=.2;rig.add(cap);const backpack=new THREE.Mesh(new THREE.BoxGeometry(.42,.55,.25),mat("#b88743"));backpack.position.set(0,1.15,-.36);rig.add(backpack);const armL=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.42,3,6),mat("#e9c29b")),armR=armL.clone();armL.position.set(-.52,1.12,0);armR.position.set(.52,1.12,0);rig.add(armL,armR);avatar.add(rig);const characterPlane=new THREE.Mesh(new THREE.PlaneGeometry(1.35,2.25),new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,alphaTest:.08}));characterPlane.position.set(0,1.15,.18);characterPlane.visible=false;avatar.add(characterPlane);characterPlaneRef.current=characterPlane;characterRigRef.current=rig;const initial=restorePositionRef.current||{x:0,y:0,z:3};avatar.position.set(THREE.MathUtils.clamp(Number(initial.x)||0,-18,18),THREE.MathUtils.clamp(Number(initial.y)||0,0,5.5),THREE.MathUtils.clamp(Number(initial.z??3),-39,2));scene.add(avatar);
  camera.position.set(0,5,9);camera.lookAt(avatar.position);let cameraAngle=0;
  let keys={},move={x:0,z:0},running=true,last=0,walk=0,interact=false,currentZone=map.areaA,lastPositionSync=0,lastPositionSyncY=avatar.position.y,wasMoving=false,lastRemoteSync=0,jumpHeight=avatar.position.y,jumpVelocity=0,jumpRequested=false;
  const keydown=e=>{if(controlsHiddenRef.current)return;const key=e.key.toLowerCase();keys[key]=true;if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key))e.preventDefault();if(key==="f"&&!e.repeat&&abilityCharacterRef.current==="piocino"){jumpRequested=true;abilityFeedbackRef.current?.("Piocino prende il volo! Tieni premuto Spazio per restare in aria.");}if(key==="e"||(key===" "&&abilityCharacterRef.current!=="piocino")){interact=true}},keyup=e=>keys[e.key.toLowerCase()]=false;
  window.addEventListener("keydown",keydown);window.addEventListener("keyup",keyup);
  const resize=()=>{setMobile(window.innerWidth<720);if(!host.clientWidth)return;camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight)};
  window.addEventListener("resize",resize);resize();
  const animate=t=>{if(!running)return;requestAnimationFrame(animate);const dt=Math.min((t-last)/1000,.05)||0;last=t;markers.forEach((m,i)=>{m.position.y=(m.userData.baseY??2.85)+Math.sin(t*.0025+i)*.18;m.rotation.y+=dt*1.5});lanterns.forEach((l,i)=>l.material.color.setHex(Math.sin(t*.003+i)*.05>0?0xffe2a2:0xf7d78a));
   if(t-lastRemoteSync>=(realtimeSync?250:300)){const live=new Set();(remotePlayersRef.current||[]).forEach(p=>{const id=p.id||p.user_id;if(!id)return;live.add(id);let entry=remoteAvatars.get(id);if(!entry){const group=new THREE.Group(),plane=new THREE.Mesh(new THREE.PlaneGeometry(1.35,2.25),new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,side:THREE.DoubleSide,depthWrite:false,alphaTest:.08}));plane.position.y=1.15;group.add(plane);scene.add(group);entry={group,plane,img:null};remoteAvatars.set(id,entry)}entry.group.position.set(THREE.MathUtils.clamp(Number(p.position?.x)||0,-18,18),THREE.MathUtils.clamp(Number(p.position?.y)||0,0,1000),THREE.MathUtils.clamp(Number(p.position?.z??3),-39,2));entry.plane.rotation.y=cameraAngle-(Number(p.position?.yaw)||0);if(p.img&&p.img!==entry.img){entry.img=p.img;new THREE.TextureLoader().load(p.img,texture=>{if(remoteAvatars.get(id)!==entry||entry.img!==p.img){texture.dispose();return}texture.colorSpace=THREE.SRGBColorSpace;entry.plane.material.map?.dispose();entry.plane.material.map=texture;entry.plane.material.needsUpdate=true},undefined,()=>{if(remoteAvatars.get(id)===entry){entry.plane.material.map=null;entry.plane.material.needsUpdate=true}})}});for(const [id,entry] of remoteAvatars){if(!live.has(id)){scene.remove(entry.group);entry.plane.material.map?.dispose();entry.plane.geometry.dispose();entry.plane.material.dispose();remoteAvatars.delete(id)}}lastRemoteSync=t}
if(jumpRequested&&jumpHeight<=.001)jumpVelocity=8.2;const piocinoFlying=abilityCharacterRef.current==="piocino"&&keys[" "];jumpRequested=false;if(piocinoFlying){jumpVelocity=0;jumpHeight=THREE.MathUtils.damp(jumpHeight,5,5.5,dt)}else if(jumpHeight>0||jumpVelocity>0){jumpVelocity-=18*dt;jumpHeight+=jumpVelocity*dt;if(jumpHeight<=0){jumpHeight=0;jumpVelocity=0}}avatar.position.y=jumpHeight;
let rawX=controlsHiddenRef.current?0:move.x+(keys.a||keys.arrowleft?-1:0)+(keys.d||keys.arrowright?1:0),rawZ=controlsHiddenRef.current?0:move.z+(keys.w||keys.arrowup?-1:0)+(keys.s||keys.arrowdown?1:0),dx=rawX*Math.cos(cameraAngle)+rawZ*Math.sin(cameraAngle),dz=-rawX*Math.sin(cameraAngle)+rawZ*Math.cos(cameraAngle),len=Math.hypot(dx,dz);const movingNow=len>0;if(movingNow){dx/=len;dz/=len;const moveSpeed=abilityCharacterRef.current==="piocino"&&avatar.position.y>1.35?6.5:5;let nx=avatar.position.x+dx*moveSpeed*dt,nz=avatar.position.z+dz*moveSpeed*dt;const blocked=avatar.position.y>1.35?false:colliders.some(c=>c.type==="rect"?Math.abs(nx-c.x)<c.hw+.45&&Math.abs(nz-c.z)<c.hd+.45:Math.hypot(nx-c.x,nz-c.z)<c.r+.45);if(!blocked){avatar.position.x=THREE.MathUtils.clamp(nx,-18,18);avatar.position.z=THREE.MathUtils.clamp(nz,-39,2)}avatar.rotation.y=Math.atan2(dx,dz);walk+=dt*9;rig.position.y=Math.sin(walk)*.07;armL.rotation.x=Math.sin(walk)*.65;armR.rotation.x=-Math.sin(walk)*.65;const zone=avatar.position.z>-13?map.areaA:map.areaB;setHint(zone);if(zone!==currentZone){currentZone=zone;locationRef.current(zone);eventRef.current({type:"zone",id:"stage-"+stage+"-"+zone,name:zone,stage:stage})}}else{rig.position.y=Math.sin(t*.0018)*.025;armL.rotation.x=armR.rotation.x=0}const movedVertically=Math.abs(avatar.position.y-lastPositionSyncY)>.12;if(((movingNow||movedVertically)&&t-lastPositionSync>=(realtimeSync?250:500))||(!movingNow&&wasMoving)){positionCallbackRef.current?.({x:avatar.position.x,y:avatar.position.y,z:avatar.position.z,yaw:avatar.rotation.y});lastPositionSync=t;lastPositionSyncY=avatar.position.y}wasMoving=movingNow;
   if(controlsHiddenRef.current){interact=false}else if(interact){interact=false;const nearby=interactables.map(o=>({...o,distance:Math.hypot(avatar.position.x-o.position.x,avatar.position.z-o.position.z)})).sort((a,b)=>a.distance-b.distance)[0];if(nearby&&nearby.distance<4.2){setDialogTitle(nearby.name);setDialog(nearby.dialogue);eventRef.current({type:nearby.type,id:nearby.id,name:nearby.name,stage:stage,zone:currentZone})}else{setDialogTitle(map.name);setDialog("Avvicinati a un abitante, allo scrigno o alla Porta delle Rune per interagire.")}}
   characterPlane.position.y=1.15+rig.position.y;characterPlane.rotation.y=cameraAngle-avatar.rotation.y;camera.position.lerp(new THREE.Vector3(avatar.position.x+Math.sin(cameraAngle)*7.5,avatar.position.y+4.6,avatar.position.z+Math.cos(cameraAngle)*7.5),.09);camera.lookAt(avatar.position.x,avatar.position.y+1,avatar.position.z-1);renderer.render(scene,camera)};
  setHint(map.areaA);setDialog("");locationRef.current(map.areaA);eventRef.current({type:"zone",id:"stage-"+stage+"-"+map.areaA,name:map.areaA,stage:stage});requestAnimationFrame(animate);const setMove=(x,z)=>move={x,z};host.__setMove=setMove;host.__setCamera=(delta)=>{cameraAngle=(cameraAngle+delta)%(Math.PI*2)};host.__interact=()=>{if(!controlsHiddenRef.current)interact=true};host.__pressFlight=()=>{if(abilityCharacterRef.current==="piocino"&&!controlsHiddenRef.current){jumpRequested=true;keys[" "]=true;abilityFeedbackRef.current?.("Piocino prende il volo!");}};host.__releaseFlight=()=>{keys[" "]=false};
  return()=>{running=false;window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);window.removeEventListener("resize",resize);if(host.__pressFlight)delete host.__pressFlight;if(host.__releaseFlight)delete host.__releaseFlight;remoteAvatars.forEach(entry=>{scene.remove(entry.group);entry.plane.material.map?.dispose();entry.plane.geometry.dispose();entry.plane.material.dispose()});remoteAvatars.clear();scene.traverse(o=>{o.geometry?.dispose();if(o.material?.dispose)o.material.dispose()});renderer.dispose();characterPlane.geometry.dispose();characterPlane.material.dispose();if(characterPlaneRef.current===characterPlane)characterPlaneRef.current=null;if(characterRigRef.current===rig)characterRigRef.current=null;if(renderer.domElement.parentNode===host)host.removeChild(renderer.domElement)};
 },[stage,restoreKey,realtimeSync,worldAbilityCharacterId]);
 useEffect(()=>{
  const plane=characterPlaneRef.current,rig=characterRigRef.current;
  if(!plane||!rig)return;
  plane.visible=false;rig.visible=true;
  if(!avatarCharacter?.img)return;
  let cancelled=false;
  const loader=new THREE.TextureLoader();
  loader.load(avatarCharacter.img,(texture)=>{
    if(cancelled){texture.dispose();return;}
    texture.colorSpace=THREE.SRGBColorSpace;
    const image=texture.image,ratio=image?.width&&image?.height?image.width/image.height:.65;
    plane.scale.set(2.25*ratio,2.25,1);
    plane.material.map=texture;plane.material.needsUpdate=true;plane.visible=true;rig.visible=false;
    characterTextureRef.current=texture;
  },undefined,()=>{if(!cancelled){plane.visible=false;rig.visible=true;}});
  return ()=>{
    cancelled=true;
    if(characterTextureRef.current){characterTextureRef.current.dispose();characterTextureRef.current=null;}
    if(plane.material.map){plane.material.map=null;plane.material.needsUpdate=true;}
    plane.visible=false;rig.visible=true;
  };
 },[avatarCharacter?.img,stage,restoreKey]);
 const control=(x,z)=>mount.current?.__setMove?.(x,z);
 const joystickMove=ev=>{const r=ev.currentTarget.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=ev.clientX-cx,dy=ev.clientY-cy,max=r.width*.34,len=Math.hypot(dx,dy),scale=len>max?max/len:1,sx=dx*scale,sy=dy*scale;setJoystick({x:sx,y:sy});control(sx/max,-sy/max)};
 const joystickEnd=()=>{control(0,0);setJoystick({x:0,y:0})};
 const camDrag=useRef({x:0,active:false});
 useEffect(()=>{if(controlsHidden){control(0,0);camDrag.current.active=false;setJoystick({x:0,y:0})}},[controlsHidden]);
 const camStart=ev=>{if(controlsHidden||ev.target.closest?.("[data-camera-ignore]"))return;camDrag.current={x:ev.clientX,active:true};ev.currentTarget.setPointerCapture?.(ev.pointerId)};
 const camMove=ev=>{if(!controlsHidden&&camDrag.current.active){const d=ev.clientX-camDrag.current.x;camDrag.current.x=ev.clientX;mount.current?.__setCamera?.(d*.008)}};
 const camEnd=()=>camDrag.current.active=false;
 const size=mobile?88:116;
 const padStyle={background:"#14251dcc",color:"#fff",border:"1px solid #ffffff55",borderRadius:"50%",backdropFilter:"blur(6px)",touchAction:"none",pointerEvents:"auto",width:size,height:size,position:"relative",userSelect:"none",display:"grid",placeItems:"center"};
 return <div onPointerDown={camStart} onPointerMove={camMove} onPointerUp={camEnd} onPointerCancel={camEnd} style={{position:"relative",width:"100%",height:"100%",minHeight:0,borderRadius:0,overflow:"hidden",border:0,boxShadow:"none",touchAction:"none"}}><div ref={mount} style={{width:"100%",height:"100%"}}/>{dialog&&<div data-camera-ignore style={{position:"absolute",top:"28%",left:"10%",right:"10%",background:"#17241fee",color:"#f5e6c5",padding:18,border:"1px solid #d6b77a",borderRadius:16,boxShadow:"0 10px 30px #0008"}}><b>{dialogTitle||map.name}</b><p style={{margin:"10px 0"}}>{dialog}</p><button data-camera-ignore onPointerDown={ev=>ev.stopPropagation()} onClick={()=>setDialog("")} style={{border:0,borderRadius:10,padding:"8px 14px",background:"#e0c17a",fontWeight:900}}>Continua</button></div>}<div style={{position:"absolute",bottom:mobile?105:90,left:12,right:12,display:controlsHidden?"none":"flex",justifyContent:"space-between",alignItems:"end",zIndex:10,pointerEvents:"none",gap:4}}><div data-camera-ignore onPointerDown={ev=>{ev.stopPropagation();ev.currentTarget.setPointerCapture?.(ev.pointerId);joystickMove(ev)}} onPointerMove={ev=>{ev.stopPropagation();joystickMove(ev)}} onPointerUp={ev=>{ev.stopPropagation();joystickEnd()}} onPointerCancel={ev=>{ev.stopPropagation();joystickEnd()}} style={{pointerEvents:"auto",...padStyle}}><div style={{position:"absolute",width:36,height:36,borderRadius:"50%",background:"#d6b77a",border:"2px solid #ffffff99",boxShadow:"0 3px 10px #0008",left:"50%",top:"50%",marginLeft:joystick.x,marginTop:joystick.y}}/><small style={{position:"absolute",bottom:8,fontSize:10,letterSpacing:1}}>MOVE</small></div><div style={{display:"flex",gap:8,pointerEvents:"auto"}}>{worldAbilityCharacterId==="piocino"&&<button data-camera-ignore onPointerDown={ev=>{ev.stopPropagation();ev.currentTarget.setPointerCapture?.(ev.pointerId);mount.current?.__pressFlight?.()}} onPointerUp={ev=>{ev.stopPropagation();mount.current?.__releaseFlight?.()}} onPointerCancel={ev=>{ev.stopPropagation();mount.current?.__releaseFlight?.()}} onContextMenu={ev=>ev.preventDefault()} style={{border:0,borderRadius:14,padding:mobile?"12px 10px":"16px 20px",background:"#9bd8e5",color:"#14211c",fontWeight:950,pointerEvents:"auto",fontSize:mobile?12:16,touchAction:"none"}}>TIENI · VOLA</button>}<button data-camera-ignore onPointerDown={ev=>ev.stopPropagation()} onClick={()=>mount.current?.__interact?.()} style={{border:0,borderRadius:14,padding:mobile?"12px 10px":"16px 20px",background:"#e0c17a",fontWeight:900,pointerEvents:"auto",fontSize:mobile?12:16}}>E · INTERAGISCI</button></div></div></div>
}
