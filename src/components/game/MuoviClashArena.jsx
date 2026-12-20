import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { isAdventureGLBCharacter, loadAdventureGLBModel } from "@/lib/adventureGLBModels";

const disposeObject = (root) => {
  root?.traverse((node) => {
    node.geometry?.dispose?.();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.filter(Boolean).forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value?.isTexture) value.dispose();
      });
      material.dispose?.();
    });
  });
};

function makeArena(scene) {
  // OLYMPUS IN THE CLOUDS: quattro piedistalli individuali su due livelli.
  const group=new THREE.Group();scene.add(group);
  const marble=new THREE.MeshStandardMaterial({color:"#e8dfce",roughness:.34,metalness:.18});
  const marbleDark=new THREE.MeshStandardMaterial({color:"#9f927e",roughness:.48,metalness:.25});
  const gold=new THREE.MeshStandardMaterial({color:"#e5b95c",roughness:.28,metalness:.72});
  const cloudMats=["#e34b4b","#287fe8","#237a45","#f2d34f","#292c31","#d8b88b","#8b63d7","#89939b","#91633d","#f2f6fa","#e5b9ae"].map(color=>new THREE.MeshStandardMaterial({color,roughness:.98,metalness:0,transparent:true,opacity:.86,depthWrite:false}));
  const hemi=new THREE.HemisphereLight("#fff5df","#7886b5",1.9);
  scene.add(hemi);
  const sun=new THREE.DirectionalLight("#fff0cf",1.65);sun.position.set(-7,16,8);scene.add(sun);
  const moon=new THREE.DirectionalLight("#9bbcff",0);moon.position.set(7,14,-8);scene.add(moon);
  const sunMesh=new THREE.Mesh(new THREE.SphereGeometry(2.65,32,24),new THREE.MeshBasicMaterial({color:"#ffd84d",transparent:true,opacity:0}));
  const sunGlow=new THREE.Mesh(new THREE.SphereGeometry(3.35,24,18),new THREE.MeshBasicMaterial({color:"#ffcf55",transparent:true,opacity:0.0,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(sunMesh);scene.add(sunGlow);
  const moonGroup=new THREE.Group();
  const moonMesh=new THREE.Mesh(new THREE.SphereGeometry(2.05,32,24),new THREE.MeshBasicMaterial({color:"#f5f2dc",transparent:true,opacity:0}));
  const moonShadow=new THREE.Mesh(new THREE.SphereGeometry(2.02,32,24),new THREE.MeshBasicMaterial({color:"#101a38"}));
  moonShadow.position.set(.9,.18,.22);
  moonGroup.add(moonMesh);moonGroup.add(moonShadow);moonGroup.position.set(0,20,-42);scene.add(moonGroup);
  const starPositions=[];
  for(let i=0;i<260;i++){
    const angle=Math.random()*Math.PI*2;
    const elevation=.12+Math.random()*1.25;
    const radius=72+Math.random()*18;
    starPositions.push(Math.cos(angle)*Math.cos(elevation)*radius,Math.sin(elevation)*radius-3,Math.sin(angle)*Math.cos(elevation)*radius-34);
  }
  const starGeometry=new THREE.BufferGeometry();
  starGeometry.setAttribute("position",new THREE.Float32BufferAttribute(starPositions,3));
  const starMaterial=new THREE.PointsMaterial({color:"#fff8dc",size:.42,transparent:true,opacity:0,depthWrite:false,sizeAttenuation:true});
  const stars=new THREE.Points(starGeometry,starMaterial);scene.add(stars);
  const fill=new THREE.DirectionalLight("#b5d7ff",.7);fill.position.set(8,10,-8);scene.add(fill);
  const addPedestal=(x,z,y,scale=1,supportHeight=0)=>{
    const pedestal=new THREE.Group();pedestal.position.set(x,y,z);pedestal.scale.setScalar(scale);group.add(pedestal);
    // Le piattaforme dei Custodi poggiano a terra tramite una colonna continua in marmo.
    if(supportHeight>0){
      const support=new THREE.Mesh(new THREE.CylinderGeometry(.66,.82,supportHeight,16),marbleDark);
      support.position.y=-supportHeight/2-.015;pedestal.add(support);
      const supportBase=new THREE.Mesh(new THREE.CylinderGeometry(.88,.94,.18,16),gold);
      supportBase.position.y=-supportHeight+.06;pedestal.add(supportBase);
      const supportCap=new THREE.Mesh(new THREE.CylinderGeometry(.78,.68,.14,16),gold);
      supportCap.position.y=-.04;pedestal.add(supportCap);
    }
    const foot=new THREE.Mesh(new THREE.CylinderGeometry(1.48,1.62,.28,12),marbleDark);foot.position.y=.14;pedestal.add(foot);
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(1.12,1.32,.82,12),marble);shaft.position.y=.67;pedestal.add(shaft);
    const capital=new THREE.Mesh(new THREE.CylinderGeometry(1.48,1.12,.24,12),gold);capital.position.y=1.2;pedestal.add(capital);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(1.62,1.48,.2,12),marble);top.position.y=1.42;pedestal.add(top);
    const trim=new THREE.Mesh(new THREE.TorusGeometry(1.52,.045,8,48),gold);trim.rotation.x=Math.PI/2;trim.position.y=1.54;pedestal.add(trim);
    for(let i=0;i<8;i++){const angle=i*Math.PI/4;const column=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.66,8),gold);column.position.set(Math.cos(angle)*1.12,.72,Math.sin(angle)*1.12);pedestal.add(column);}
    return pedestal;
  };
  // Piattaforma celeste centrale con nuvole volumetriche ai bordi.
  const base=new THREE.Mesh(new THREE.CylinderGeometry(10.5,11,.48,96),marbleDark);base.scale.z=1.18;base.position.y=-.6;group.add(base);
  const deck=new THREE.Mesh(new THREE.CylinderGeometry(10.25,10.5,.22,96),marble);deck.scale.z=1.18;deck.position.y=-.27;group.add(deck);
  const outer=new THREE.Mesh(new THREE.TorusGeometry(10.2,.13,10,120),gold);outer.rotation.x=Math.PI/2;outer.scale.y=1.18;outer.position.y=-.12;group.add(outer);
  const inner=new THREE.Mesh(new THREE.TorusGeometry(8.7,.045,8,120),marbleDark);inner.rotation.x=Math.PI/2;inner.scale.y=1.18;inner.position.y=-.1;group.add(inner);
  // Piedistalli alleati bassi in primo piano e Custodi rialzati sullo sfondo.
  // Piedistalli riallineati alla formazione spostata a sinistra e allargati per i modelli maggiori.
  addPedestal(-2.95,5.25,0,1.12);addPedestal(1.75,5.25,0,1.12);
  addPedestal(-4.45,-5.15,2.25,1.12,2.25);addPedestal(.25,-5.15,2.25,1.12,2.25);
  // Cielo di Olympus: molte più nuvole, disposte a fasce e abbassate fino alla linea dei piedistalli.
  const cloudOrbit=new THREE.Group();
  // Il gruppo ruota attorno al centro dell'arena: le nuvole seguono un anello
  // esterno e non possono attraversare il disco di gioco.
  cloudOrbit.position.set(0,4,0);
  scene.add(cloudOrbit);
  const factionCloudColors=cloudMats;
  const rand=(min,max)=>min+Math.random()*(max-min);
  const cloudPuffGeometry=new THREE.IcosahedronGeometry(1,2);
  const cloudVertices=cloudPuffGeometry.attributes.position;
  for(let v=0;v<cloudVertices.count;v++){
    const x=cloudVertices.getX(v),y=cloudVertices.getY(v),z=cloudVertices.getZ(v);
    const wave=Math.sin(x*5.1+y*3.7+z*4.3)*.045+Math.sin(x*8.2-z*6.1)*.025;
    const factor=1+wave;
    cloudVertices.setXYZ(v,x*factor,y*factor,z*factor);
  }
  cloudPuffGeometry.computeVertexNormals();
  const makeCloud=(parent,color,size,x,y,z)=>{
    const cloud=new THREE.Group();cloud.position.set(x,y,z);parent.add(cloud);
    const puffs=[[0,0,0,rand(.95,1.3)]];
    const density=5+Math.floor(Math.random()*8);
    const capillarity=1+Math.floor(Math.random()*5);
    for(let i=0;i<density;i++){
      const angle=(i/density)*Math.PI*2+rand(-.35,.35);
      const radius=rand(.45,1.35);
      puffs.push([Math.cos(angle)*radius,rand(-.2,.48),Math.sin(angle)*radius,rand(.36,.82)]);
    }
    for(let branch=0;branch<capillarity;branch++){
      const angle=rand(0,Math.PI*2);
      const length=rand(1.0,2.1);
      const steps=2+Math.floor(Math.random()*3);
      for(let step=1;step<=steps;step++){
        const distance=length*step/steps;
        puffs.push([Math.cos(angle)*distance,rand(-.18,.32),Math.sin(angle)*distance,rand(.2,.48)]);
      }
    }
    const puffCloud=new THREE.InstancedMesh(cloudPuffGeometry,color,puffs.length);
    const matrix=new THREE.Matrix4();
    const position=new THREE.Vector3();
    const scaleVector=new THREE.Vector3();
    const quaternion=new THREE.Quaternion();
    puffs.forEach(([px,py,pz,scale],index)=>{
      position.set(px*size,py*size,pz*size);
      scaleVector.set(size*scale*rand(1.15,1.65),size*scale*rand(.68,.98),size*scale*rand(.82,1.28));
      matrix.compose(position,quaternion,scaleVector);
      puffCloud.setMatrixAt(index,matrix);
    });
    puffCloud.instanceMatrix.needsUpdate=true;
    cloud.add(puffCloud);
    return cloud;
  };
  // Formazioni casuali lungo una corona più esterna: nessuna nube entra nel disco dell'arena.
  // Ogni formazione è composta da 1, 2 o 3 gruppi dello stesso colore.
  // Densità e capillarità cambiano indipendentemente per ogni gruppo.
  const cloudCount=27+Math.floor(Math.random()*8);
  for(let i=0;i<cloudCount;i++){
    const angle=(i/cloudCount)*Math.PI*2+rand(-.13,.13);
    const radiusX=rand(30,40);
    const radiusZ=rand(29,39);
    const colorIndex=Math.floor(Math.random()*factionCloudColors.length);
    const color=factionCloudColors[colorIndex];
    const x=Math.cos(angle)*radiusX;
    const z=Math.sin(angle)*radiusZ;
    const y=rand(-6.5,7.5);
    const size=rand(1.45,2.5);
    const clusterCount=1+Math.floor(Math.random()*3);
    const spread=rand(2.4,4.2);
    for(let part=0;part<clusterCount;part++){
      const offset=clusterCount===1?0:(part-(clusterCount-1)/2)*spread;
      makeCloud(
        cloudOrbit,
        color,
        size*rand(.78,1.12),
        x+offset*Math.cos(angle+Math.PI/2),
        y+rand(-.9,.9),
        z+offset*Math.sin(angle+Math.PI/2)
      );
    }
  }
  scene.background=new THREE.Color("#9ab8e9");
  scene.fog=new THREE.Fog("#d4e2ff",65,135);
  // La luce ambientale e le due sorgenti direzionali vengono regolate a ogni turno.
  return {cloudOrbit,sun,moon,moonMesh,moonGroup,moonShadow,sunMesh,sunGlow,stars,starMaterial,hemi,fill};
}
const PORTAL_COLORS = {
  Demone: "#e34b4b",
  Marino: "#287fe8",
  Natura: "#237a45",
  Luce: "#f2d34f",
  Umano: "#292c31",
  Dolce: "#d8b88b",
  Mago: "#8b63d7",
  Robot: "#89939b",
  Orso: "#91633d",
  Nuvola: "#f2f6fa",
  Salato: "#e5b9ae",
  Arabnite: "#f28c28",
  Amaro: "#6f4e37",
  Umami: "#c58b58",
};
const factionColor = (fighterOrType) => {
  const type = typeof fighterOrType === "string"
    ? fighterOrType
    : fighterOrType?.tipo || fighterOrType?.fazione || fighterOrType?.type;
  return PORTAL_COLORS[type] || "#d6b77a";
};

function FighterTag({ fighter, side }) {
  if (!fighter) return null;
  const hp = Math.max(0, Math.min(Number(fighter.hpMax) || 1, Number(fighter.hp) || 0));
  const max = Math.max(1, Number(fighter.hpMax) || 1);
  const color = side === "player" ? "#a9e3b2" : "#ff9d87";
  return <div style={{ minWidth: 0, padding: "5px 8px", borderRadius: 9, background: side === "player" ? "#10291ddd" : "#321512dd", border: "1px solid " + color + "77", color: "#fff1df", textAlign: "center", boxShadow: "0 4px 14px #0008" }}>
    <strong style={{ display: "block", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fighter.nome || fighter.name || "Sognatore"}</strong>
    <div style={{ height: 5, marginTop: 5, borderRadius: 9, background: "#ffffff28", overflow: "hidden" }}><div style={{ height: "100%", width: (hp / max * 100) + "%", background: color, transition: "width .25s" }} /></div>
    <span style={{ display: "block", fontSize: 9, color, marginTop: 2 }}>{hp}/{max}</span>
  </div>;
}

export default function MuoviClashArena({ allies = [], enemies = [], mobile = false, fullscreen = false, currentEvent = null, eventKey = "", turnNumber = 1, isPlayingEvents = false, eventText = "" }) {
  const hostRef = useRef(null);
  const visualEventRef = useRef({ event: currentEvent, key: eventKey });
  visualEventRef.current = { event: currentEvent, key: eventKey };
  const timeTurnRef = useRef(turnNumber);
  timeTurnRef.current = turnNumber;
  const [eventTextReady, setEventTextReady] = useState(false);
  const eventDisplayRef = useRef({ isPlayingEvents, eventText, eventTextReady });
  eventDisplayRef.current = { isPlayingEvents, eventText, eventTextReady };
  useEffect(() => {
    const delayedAttackText = currentEvent?.kind === "attack" && Boolean(eventKey);
    setEventTextReady(!delayedAttackText);
    if (!delayedAttackText) return undefined;
    const timer = window.setTimeout(() => setEventTextReady(true), 820);
    return () => window.clearTimeout(timer);
  }, [eventKey, currentEvent?.kind]);
  const [failedIds, setFailedIds] = useState([]);
  const [showTurnAnnouncement, setShowTurnAnnouncement] = useState(Number(turnNumber) > 0);
  useEffect(() => {
    if (Number(turnNumber) <= 0) {
      setShowTurnAnnouncement(false);
      return undefined;
    }
    setShowTurnAnnouncement(true);
    const timer = window.setTimeout(() => setShowTurnAnnouncement(false), 2200);
    return () => window.clearTimeout(timer);
  }, [turnNumber]);
  const [loading, setLoading] = useState(true);
  const allFighters = [...allies.map((fighter) => ({ fighter, side: "player" })), ...enemies.map((fighter) => ({ fighter, side: "enemy" }))].filter((entry) => entry.fighter);
  const signature = allFighters.map(({ fighter, side }) => side + ":" + (fighter.originalId || fighter.id)).join("|");
  const fighterStateRef = useRef(new Map());
  const syncFightersRef = useRef(null);
  // Lo stato visivo del KO deve seguire gli HP del frame corrente.
  // Il flag fainted dello stato finale server può arrivare in anticipo rispetto
  // all'evento animato: non deve far sparire un GLB ancora vivo.
  fighterStateRef.current = new Map(allFighters.map(({fighter})=>[fighter.id,{
    hp:Math.max(0,Number(fighter.hp)||0),
    fainted:Number(fighter.hp)<=0
  }]));
  useEffect(() => { syncFightersRef.current?.(allFighters); }, [signature]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    let frame = 0;
    let renderer = null;
    let observer = null;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(mobile ? 43 : 40, 1, 0.1, 100);
    // Inquadra entrambe le coppie anche sugli schermi stretti.
    camera.position.set(0, mobile ? 15.5 : 12.5, mobile ? 27 : 23);
    camera.lookAt(0, 2.2, 0);
    const sky = makeArena(scene);
    const {cloudOrbit,sun,moon,moonMesh,moonGroup,moonShadow,sunMesh,sunGlow,stars,starMaterial,hemi,fill} = sky;
    const fightersGroup = new THREE.Group();
    scene.add(fightersGroup);
    const effectsGroup = new THREE.Group();
    scene.add(effectsGroup);
    const loadedModels = [];
    let lastVisualEventKey = "";
    let projectileEffect = null;
    let impactEffect = null;
    const teleportEffects = [];
    let animationElapsed = 0;
    const createTeleportEffect = (position, color = "#c8a7ff") => {
      const portal = new THREE.Group();
      portal.position.set(position.x, 0.08, position.z);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.075, 10, 48),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
      );
      ring.rotation.x = Math.PI / 2;
      portal.add(ring);
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.035, 8, 40),
        new THREE.MeshBasicMaterial({ color: "#fff3d4", transparent: true, opacity: 0.85 })
      );
      innerRing.rotation.x = Math.PI / 2;
      portal.add(innerRing);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.95, 4.8, 20, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 2.35;
      portal.add(beam);
      const sparks = new THREE.Group();
      for (let i=0;i<18;i++) {
        const angle=i*Math.PI*2/18;
        const spark=new THREE.Mesh(
          new THREE.SphereGeometry(0.055+(i%3)*0.018,8,6),
          new THREE.MeshBasicMaterial({color:i%3===0?"#fff1c8":color,transparent:true,opacity:.95})
        );
        spark.position.set(Math.cos(angle)*(.72+(i%2)*.3),.25+(i%6)*.52,Math.sin(angle)*(.72+(i%2)*.3));
        sparks.add(spark);
      }
      portal.add(sparks);
      effectsGroup.add(portal);
      teleportEffects.push({portal,ring,innerRing,beam,sparks,startedAt:animationElapsed});
      return portal;
    };
    const clearCombatEffects = () => {
      [projectileEffect, impactEffect, ...teleportEffects.map(effect=>effect.portal)].filter(Boolean).forEach((object) => {
        effectsGroup.remove(object);
        disposeObject(object);
      });
      teleportEffects.length=0;
      projectileEffect = null;
      impactEffect = null;
    };
    const resize = () => {
      if (!renderer || !host) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const orbitTarget = new THREE.Vector3(0, 2.2, 0);
    const orbitOffset = camera.position.clone().sub(orbitTarget);
    const orbitSpherical = new THREE.Spherical().setFromVector3(orbitOffset);
    let dragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    const updateOrbit = (deltaX, deltaY) => {
      orbitSpherical.theta -= deltaX * 0.008;
      orbitSpherical.phi = THREE.MathUtils.clamp(orbitSpherical.phi + deltaY * 0.005, 0.72, 1.42);
      camera.position.copy(orbitTarget).add(new THREE.Vector3().setFromSpherical(orbitSpherical));
      camera.lookAt(orbitTarget);
    };
    const onPointerDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      renderer?.domElement.setPointerCapture?.(event.pointerId);
      if (renderer?.domElement) renderer.domElement.style.cursor = "grabbing";
    };
    const onPointerMove = (event) => {
      if (!dragging) return;
      const deltaX = event.clientX - lastPointerX;
      const deltaY = event.clientY - lastPointerY;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      updateOrbit(deltaX, deltaY);
    };
    const onPointerUp = (event) => {
      dragging = false;
      if (renderer?.domElement?.hasPointerCapture?.(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
      if (renderer?.domElement) renderer.domElement.style.cursor = "grab";
    };
    const cleanup = () => {
      if (renderer) {
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      }
      disposeObject(scene);
      if (renderer) {
        renderer.domElement.parentNode === host && host.removeChild(renderer.domElement);
        renderer = null;
      }
    };
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !mobile, alpha: false, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.7));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.style.cursor = "grab";
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointermove", onPointerMove);
      renderer.domElement.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("pointercancel", onPointerUp);
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(host);
    } catch (error) {
      setLoading(false);
      setFailedIds(allFighters.map(({ fighter }) => fighter.id));
      cleanup();
      return undefined;
    }
    let fightersReady = false;
    // Serializza gli aggiornamenti della formazione: due switch ravvicinati
    // non devono avviare due caricamenti GLB concorrenti per lo stesso slot.
    let syncQueue = Promise.resolve();
    const syncFighters = async (entries) => {
      const wanted = new Set(entries.map(({fighter}) => fighter.id));
      const activeVisual = visualEventRef.current?.event;
      if (activeVisual?.kind === "switch" && activeVisual.outgoingId) wanted.add(activeVisual.outgoingId);
      for (let i=loadedModels.length-1;i>=0;i--) {
        const model=loadedModels[i];
        if (!wanted.has(model.userData.fighterId)) {
          fightersGroup.remove(model);
          disposeObject(model);
          loadedModels.splice(i,1);
        }
      }
      const failed=[];
      await Promise.all(entries.map(async ({fighter,side},index)=>{
        if (loadedModels.some(model=>model.userData.fighterId===fighter.id)) return;
        // Un modello aggiunto alla lista dopo il calcolo dei danni non è
        // automaticamente un nuovo ingresso: può essere un combattente già
        // presente che viene reinserito nella sincronizzazione della lineup.
        // L'animazione d'ingresso è riservata esclusivamente agli switch espliciti.
        try {
                  const id = fighter.originalId || fighter.id;
                  if (!isAdventureGLBCharacter(id)) throw new Error("GLB non configurato: " + id);
                  const model = await loadAdventureGLBModel(id, { targetHeight: mobile ? 4.5 : 5.0 });
                  if (cancelled) { disposeObject(model); return; }
                  // Un controllo finale evita duplicati anche se una sincronizzazione
                  // precedente aveva già completato il caricamento dello stesso Sognatore.
                  if (loadedModels.some((existing) => existing.userData.fighterId === fighter.id)) {
                    disposeObject(model);
                    return;
                  }
                  const isAlly = side === "player";
                  const sideIndex = entries.slice(0, index).filter((entry) => entry.side === side).length;
                  // Due coppie leggibili e simmetriche: nessun modello ai margini o sovrapposto.
                  // Coppie più compatte: gli alleati sono ravvicinati tra loro,
                  // mentre i Custodi mantengono un po' più spazio per non sovrapporsi.
                  const formations = isAlly
                    ? [[-2.95, 1.68, 5.25], [1.75, 1.68, 5.25]]
                    : [[-4.45, 3.93, -5.15], [0.25, 3.93, -5.15]];
                  const position = formations[sideIndex] || formations[0];
                  model.position.set(...position);
                  model.userData.baseX = position[0];
                  model.userData.baseZ = position[2];
                  model.userData.baseRotationY = isAlly ? Math.PI : 0;
                  const motionId = String(id || "").toLowerCase();
                  let motionHash = 0;
                  for (let h = 0; h < motionId.length; h += 1) motionHash = (motionHash * 31 + motionId.charCodeAt(h)) >>> 0;
                  const motionType = String(fighter.tipo || fighter.fazione || "").toLowerCase();
                  const motionKind = /fuoco|demone|lava/.test(motionType) ? "fire" : /acqua|marino|mare|ghiaccio/.test(motionType) ? "water" : /natura|erba|bosco/.test(motionType) ? "nature" : /robot|metallo|tecnologia/.test(motionType) ? "robot" : /nuvola|aria|vento/.test(motionType) ? "air" : "spirit";
                  const motionProfiles = { fire: [1.25, 0.045, 0.09], water: [0.62, 0.035, 0.045], nature: [0.78, 0.022, 0.035], robot: [0.42, 0.012, 0.018], air: [0.95, 0.055, 0.075], spirit: [0.82, 0.03, 0.05] };
                  const motionProfile = motionProfiles[motionKind];
                  model.userData.motionRate = motionProfile[0] + (motionHash % 23) / 100;
                  model.userData.motionAmplitude = motionProfile[1] + (motionHash % 9) / 1000;
                  model.userData.motionPhase = (motionHash % 628) / 100;
                  model.userData.attackStartedAt = -100;
                  model.userData.hitStartedAt = -100;
                  model.userData.switchStartedAt = null;
                  model.userData.switchRole = "in";
                  model.userData.wasAttacking = false;
                  model.userData.motionStyle = motionHash % 4;
                  model.userData.koLean = (motionHash % 2 ? 1 : -1) * (1.22 + (motionHash % 5) * 0.075);
                  model.userData.koSpin = (motionHash % 2 ? 1 : -1) * (0.12 + (motionHash % 4) * 0.025);
                  // Dream Clash: tutti i modelli sono ridotti del 25% rispetto alla scala GLB originale.
                  model.userData.dreamClashBaseScale = (Number(model.scale.x) || 1) * 0.75;
                  // Ruota tutti e quattro i modelli di 180° rispetto all'orientamento attuale.
                  model.rotation.y = isAlly ? Math.PI : 0;
                  model.userData.baseY = position[1];
                  model.userData.baseRotationZ = 0;
                  model.userData.isAlly = isAlly;
                  fightersGroup.add(model);
                  model.userData.fighterId = fighter.id;
                  model.userData.factionColor = factionColor(fighter);
                  model.userData.koProgress = 0;
                  const activeVisual = visualEventRef.current || {};
                  const isExplicitIncoming = activeVisual.event?.kind === "switch"
                    && activeVisual.event.incomingId === fighter.id;
                  if (isExplicitIncoming) {
                    model.userData.switchStartedAt = animationElapsed;
                    model.scale.setScalar(0.001);
                    model.position.y = model.userData.baseY + 2.7;
                    createTeleportEffect(model.position, model.userData.factionColor);
                  }
          
                  // La protezione avvolge il piedistallo e lascia il Sognatore completamente libero.
                  const shieldColor = model.userData.factionColor;
                  const pedestalShield = new THREE.Group();
                  pedestalShield.position.set(position[0], position[1] - 1.66, position[2]);
                  const shield = new THREE.Mesh(
                    new THREE.CylinderGeometry(1.86, 2.06, 2.28, 48, 1, true),
                    new THREE.MeshBasicMaterial({
                      color: shieldColor,
                      transparent: true,
                      opacity: 0.14,
                      side: THREE.DoubleSide,
                      depthWrite: false,
                      blending: THREE.AdditiveBlending,
                    })
                  );
                  shield.position.y = 1.16;
                  pedestalShield.add(shield);
                  const shieldWire = new THREE.Mesh(
                    new THREE.CylinderGeometry(1.88, 2.08, 2.3, 32, 1, true),
                    new THREE.MeshBasicMaterial({
                      color: shieldColor,
                      wireframe: true,
                      transparent: true,
                      opacity: 0.42,
                      depthWrite: false,
                      blending: THREE.AdditiveBlending,
                    })
                  );
                  shieldWire.position.y = 1.16;
                  pedestalShield.add(shieldWire);
                  const shieldRing = new THREE.Mesh(
                    new THREE.TorusGeometry(1.98, 0.07, 10, 64),
                    new THREE.MeshBasicMaterial({
                      color: shieldColor,
                      transparent: true,
                      opacity: 0.98,
                      depthWrite: false,
                      blending: THREE.AdditiveBlending,
                    })
                  );
                  shieldRing.rotation.x = Math.PI / 2;
                  shieldRing.position.y = 0.12;
                  pedestalShield.add(shieldRing);
                  const upperShieldRing = new THREE.Mesh(
                    new THREE.TorusGeometry(1.82, 0.045, 8, 56),
                    new THREE.MeshBasicMaterial({
                      color: shieldColor,
                      transparent: true,
                      opacity: 0.62,
                      depthWrite: false,
                      blending: THREE.AdditiveBlending,
                    })
                  );
                  upperShieldRing.rotation.x = Math.PI / 2;
                  upperShieldRing.position.y = 2.3;
                  pedestalShield.add(upperShieldRing);
                  pedestalShield.visible = false;
                  fightersGroup.add(pedestalShield);
                  model.userData.pedestalShield = pedestalShield;
                  model.userData.shieldMesh = shield;
                  model.userData.shieldWire = shieldWire;
                  model.userData.shieldRing = shieldRing;
                  model.userData.upperShieldRing = upperShieldRing;
                  loadedModels.push(model);
        } catch (error) {
          failed.push(fighter.id);
          console.warn("Arena 3D: GLB non caricato", fighter.id, error);
        }
      }));
      return failed;
    };
    syncFightersRef.current = (entries) => {
      if (!fightersReady) return;
      const snapshot = entries.map((entry) => ({ ...entry }));
      syncQueue = syncQueue.then(async () => {
        if (cancelled) return;
        const failed = await syncFighters(snapshot);
        if (!cancelled) setFailedIds(failed);
      }).catch((error) => {
        console.warn("Arena 3D: sincronizzazione switch non riuscita", error);
      });
    };
    // L'arena diventa visibile solo quando tutti i GLB richiesti sono stati
    // scaricati, decodificati e istanziati. Il preload avviene già in lobby,
    // quindi qui deve restare soltanto il lavoro leggero di clonazione.
    syncFighters(allFighters).then((failed) => {
      if (cancelled) return;
      fightersReady = true;
      setFailedIds(failed);
      setLoading(false);
      const clock = new THREE.Clock();
      const animate = () => {
        if (cancelled || !renderer) return;
        const elapsed = clock.getElapsedTime();
        animationElapsed = elapsed;
        // Ciclo completo in 8 turni: alba, giorno, tramonto e notte sono visibili
        // anche nelle partite brevi. Ogni turno avanza di tre ore.
        const cycleTurn = Math.max(1, Number(timeTurnRef.current) || 1);
        const hour = (6 + ((cycleTurn - 1) % 8) * 3) % 24;
        const daylight = THREE.MathUtils.clamp(Math.sin(((hour - 6) / 12) * Math.PI), 0, 1);
        const twilight = Math.max(
          THREE.MathUtils.clamp(1 - Math.abs(hour - 6) / 2.4, 0, 1),
          THREE.MathUtils.clamp(1 - Math.abs(hour - 18) / 2.4, 0, 1)
        );
        const night = 1 - daylight;
        const skyColor = new THREE.Color("#101a38")
          .lerp(new THREE.Color("#f2a17b"), twilight)
          .lerp(new THREE.Color("#91c8f2"), daylight);
        scene.background.copy(skyColor);
        if(scene.fog) scene.fog.color.copy(skyColor);
        hemi.intensity = 0.48 + daylight * 1.62 + twilight * 0.28;
        sun.intensity = 0.08 + daylight * 1.85 + twilight * 0.42;
        moon.intensity = 0.12 + night * 1.05;
        fill.intensity = 0.28 + daylight * 0.62 + night * 0.24;
        const solarAngle = ((hour - 6) / 24) * Math.PI * 2;
        sun.position.set(Math.cos(solarAngle) * 38, Math.sin(solarAngle) * 34, -24);
        moon.position.copy(sun.position).multiplyScalar(-1);
        const celestialPosition=new THREE.Vector3(-sun.position.x * 0.78, -sun.position.y * 0.78 + 5, -42);
        moonGroup.position.copy(celestialPosition);
        moonMesh.material.opacity = THREE.MathUtils.clamp(night * 1.2, 0, 1);
        moonGroup.visible = night > 0.48;
        moonShadow.material.color.copy(skyColor);
        const isSunset=twilight>0.18 && hour>=15;
        const sunTint=new THREE.Color(isSunset?"#f04432":"#ffd52f");
        sunMesh.position.copy(sun.position);
        sunGlow.position.copy(sun.position);
        sunMesh.material.color.copy(sunTint);
        sunMesh.material.opacity=THREE.MathUtils.clamp(daylight*1.15+twilight*.9,0,1);
        sunMesh.visible=sunMesh.material.opacity>.08;
        sunGlow.material.color.copy(sunTint);
        sunGlow.material.opacity=THREE.MathUtils.clamp(daylight*.16+twilight*.24,0,.32);
        sunGlow.visible=sunGlow.material.opacity>.02;
        starMaterial.opacity=THREE.MathUtils.clamp(night*1.05,0,.96);
        starMaterial.size=.28+Math.sin(elapsed*2.1)*.07;
        stars.visible=night>.28;
        // Nuvole definite e distanti: movimento lento, senza invadere il campo.
        if (cloudOrbit) cloudOrbit.rotation.y = elapsed * 0.012;
        const visual = visualEventRef.current || {};
        const visualEvent = visual.event;
        const visualKey = visual.key || "";
        if (visualKey && visualKey !== lastVisualEventKey) {
          lastVisualEventKey = visualKey;
          clearCombatEffects();
          if (visualEvent?.kind === "switch") {
            const incomingModel = loadedModels.find((model) => model.userData.fighterId === visualEvent.incomingId);
            const outgoingModel = loadedModels.find((model) => model.userData.fighterId === visualEvent.outgoingId);
            if (outgoingModel) {
              outgoingModel.userData.switchStartedAt = elapsed;
              outgoingModel.userData.switchRole = "out";
              outgoingModel.userData.switchRemoveAt = elapsed + 0.86;
              createTeleportEffect(outgoingModel.position, outgoingModel.userData.factionColor);
            }
            if (incomingModel) {
              incomingModel.userData.switchStartedAt = elapsed;
              incomingModel.userData.switchRole = "in";
              incomingModel.scale.setScalar(0.001);
              incomingModel.position.y = incomingModel.userData.baseY + 2.7;
              createTeleportEffect(incomingModel.position, incomingModel.userData.factionColor);
            }
          }
          if (visualEvent?.kind === "attack") {
            const attackerModel = loadedModels.find((model) => model.userData.fighterId === visualEvent.attackerId);
            const targetModel = loadedModels.find((model) => model.userData.fighterId === visualEvent.targetId);
            if (attackerModel && targetModel) {
              const start = attackerModel.getWorldPosition(new THREE.Vector3());
              const end = targetModel.getWorldPosition(new THREE.Vector3());
              start.y += 1.35;
              end.y += 1.25;
              const color = PORTAL_COLORS[visualEvent.faction] || attackerModel.userData.factionColor || "#d6b77a";
              const damage = Math.max(0, Number(visualEvent.dmg) || 0);
              const size = (0.55 + Math.min(damage, 24) * 0.045) * 2;
              const orb = new THREE.Group();
              const core = new THREE.Mesh(
                new THREE.SphereGeometry(0.48, 24, 18),
                new THREE.MeshBasicMaterial({ color })
              );
              const glow = new THREE.Mesh(
                new THREE.SphereGeometry(0.78, 20, 16),
                new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false })
              );
              orb.add(glow, core);
              orb.scale.setScalar(size);
              effectsGroup.add(orb);
              projectileEffect = orb;
              projectileEffect.userData = { start, end, startedAt: elapsed, duration: 0.82, size };
              attackerModel.userData.attackStartedAt = elapsed;
              attackerModel.userData.attackDirection = attackerModel.userData.isAlly ? -1 : 1;
              targetModel.userData.hitStartedAt = elapsed;
              targetModel.userData.hitDirection = attackerModel.userData.isAlly ? 1 : -1;
              const targetState = fighterStateRef.current.get(visualEvent.targetId);
              if (targetState?.hp <= 0) {
                targetModel.userData.koDelayUntil = elapsed + projectileEffect.userData.duration;
              }

              const impact = new THREE.Mesh(
                new THREE.TorusGeometry(0.34, 0.045, 8, 32),
                new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })
              );
              impact.rotation.x = Math.PI / 2;
              impact.position.copy(end);
              impactEffect = impact;
              effectsGroup.add(impact);
              impactEffect.userData = { startedAt: elapsed + 0.82 };
            }
          }
        }

        for (let i = loadedModels.length - 1; i >= 0; i -= 1) {
          const model = loadedModels[i];
          if (model.userData.switchRole === "out" && model.userData.switchRemoveAt != null && elapsed >= model.userData.switchRemoveAt) {
            fightersGroup.remove(model);
            disposeObject(model);
            loadedModels.splice(i, 1);
          }
        }

        loadedModels.forEach((model, index) => {
          const fighterState=fighterStateRef.current.get(model.userData.fighterId);
          // Mai ribaltare/assorbire un Sognatore con HP ancora positivi.
          // In Dream Clash il KO visivo coincide esclusivamente con HP = 0.
          const hasZeroHp=Boolean(fighterState && fighterState.hp<=0);
          // Per gli attacchi letali il ribaltamento parte soltanto all'impatto
          // della sfera, mai durante la preparazione o il lancio.
          const isDefeated=hasZeroHp && elapsed >= (model.userData.koDelayUntil || 0);
          // Il modello resta in scena durante la caduta e viene rimosso solo
          // dopo che l'animazione completa di ribaltamento è terminata.
          const wasDefeated=model.userData.wasDefeated||false;
          if(isDefeated&&!wasDefeated){
            model.userData.wasDefeated=true;
            model.userData.absorbStarted=false;
          }
          if(!hasZeroHp){
            model.userData.wasDefeated=false;
            model.userData.absorbStarted=false;
            model.userData.koDelayUntil=0;
          }
          // KO in due fasi distinte: prima caduta completa, poi assorbimento.
          // Il portale NON compare e il modello NON si riduce durante il ribaltamento.
          model.userData.koProgress=THREE.MathUtils.damp(model.userData.koProgress,isDefeated?1:0,2.35,1/60);
          const ko=model.userData.koProgress;
          const fallProgress=THREE.MathUtils.smoothstep(ko,0,0.62);
          const absorbProgress=THREE.MathUtils.smoothstep(ko,0.62,1);
          if(isDefeated&&ko>=0.62&&!model.userData.absorbStarted){
            model.userData.absorbStarted=true;
            createTeleportEffect(model.position,model.userData.factionColor);
          }
          model.visible=!(isDefeated&&ko>=0.995);
          const switchAge = model.userData.switchStartedAt == null ? 1 : Math.max(0, Math.min(1, (elapsed - model.userData.switchStartedAt) / 0.82));
          const switchEase = switchAge * switchAge * (3 - 2 * switchAge);
          const switchIn = model.userData.switchRole !== "out";
          const switchScale = model.userData.switchStartedAt == null ? 1 : (switchIn ? switchEase : 1 - switchEase);
          const koShrink = 1 - absorbProgress*0.99;
          model.scale.setScalar(Math.max(0.001,(model.userData.dreamClashBaseScale || 0.75)*switchScale*koShrink));
          const idlePhase = elapsed * (model.userData.motionRate || 0.8) + (model.userData.motionPhase || 0);
          const idleSway = Math.sin(idlePhase) * (model.userData.motionAmplitude || 0.025);
          const style = model.userData.motionStyle || 0;
          const idleBob = Math.sin(idlePhase * 1.7) * (style === 3 ? 0.16 : style === 0 ? 0.11 : 0.07);
          const idleLean = Math.sin(idlePhase * (style === 0 ? 0.72 : style === 1 ? 1.08 : style === 2 ? 0.48 : 0.9)) * (0.085 + style * 0.018);
          const idleLift = Math.sin(idlePhase * (style === 2 ? 0.52 : 1.25)) * (style === 2 ? 0.09 : 0.12);
          const switchOffset = model.userData.switchStartedAt != null && switchAge < 1
            ? (switchIn ? 2.7 * (1 - switchEase) + Math.sin(switchAge * Math.PI) * 0.35 : -1.65 * switchEase)
            : 0;
          const attackAge = elapsed - (model.userData.attackStartedAt ?? -100);
          const attackPulse = attackAge >= 0 && attackAge < 0.92 ? Math.sin(Math.PI * attackAge / 0.92) : 0;
          const attackDirection = model.userData.attackDirection || (model.userData.isAlly ? -1 : 1);
          const hitAge = elapsed - (model.userData.hitStartedAt ?? -100);
          const hitPulse = hitAge >= 0 && hitAge < 0.68 ? Math.sin(Math.PI * hitAge / 0.68) : 0;
          const hitDirection = model.userData.hitDirection || (model.userData.isAlly ? -1 : 1);
          model.position.x = (model.userData.baseX || 0) + Math.sin(idlePhase * 0.55) * 0.10 + attackDirection * attackPulse * 0.18;
          // L'affondo deve essere leggibile anche su mobile: il modello avanza
          // nettamente verso il bersaglio, si solleva e poi torna al piedistallo.
          model.position.z = (model.userData.baseZ || 0) + attackDirection * attackPulse * 2.15 - hitDirection * hitPulse * 1.05;
          model.position.y = model.userData.baseY + idleBob + idleLift + idleSway + switchOffset + attackPulse * 0.62 - hitPulse * 0.28 - fallProgress*0.5;
          model.scale.setScalar(Math.max(0.001,(model.userData.dreamClashBaseScale || 0.75)*switchScale*koShrink*(1 + attackPulse*0.18 - hitPulse*0.13)));
          model.rotation.y = (model.userData.baseRotationY || 0) + idleLean + attackDirection * attackPulse * 0.42;
          model.rotation.z = Math.sin(idlePhase * 0.58) * 0.035 - attackDirection * attackPulse * 0.22 + hitDirection * hitPulse * 0.42 + (model.userData.koLean || 1.3) * fallProgress;
          model.rotation.x = -fallProgress * 0.28 + (model.userData.koSpin || 0.14) * fallProgress - attackPulse * 0.24 + hitPulse * 0.30;
          if (model.userData.switchStartedAt != null && switchAge >= 1 && model.userData.switchRole === "in") model.userData.switchStartedAt = null;

          const shieldActive = visualEvent?.kind === "protect" && visualEvent.actorId === model.userData.fighterId;
          const pedestalShield = model.userData.pedestalShield;
          const shield = model.userData.shieldMesh;
          const shieldWire = model.userData.shieldWire;
          const shieldRing = model.userData.shieldRing;
          const upperShieldRing = model.userData.upperShieldRing;
          if (pedestalShield && shield && shieldWire && shieldRing && upperShieldRing) {
            pedestalShield.visible = shieldActive;
            if (shieldActive) {
              const pulse = 1 + Math.sin(elapsed * 7.5) * 0.045;
              shield.scale.set(pulse, 1, pulse);
              shieldWire.scale.set(pulse, 1, pulse);
              shieldWire.rotation.y = -elapsed * 0.85;
              shield.material.opacity = 0.10 + (Math.sin(elapsed * 7.5) + 1) * 0.035;
              shieldRing.rotation.z = elapsed * 1.25;
              shieldRing.scale.setScalar(1 + Math.sin(elapsed * 7.5) * 0.045);
              upperShieldRing.rotation.z = -elapsed * 0.9;
            }
          }
          model.userData.updateAnimation?.(elapsed, false);
        });

        for(let i=teleportEffects.length-1;i>=0;i--){
          const effect=teleportEffects[i];
          const age=elapsed-effect.startedAt;
          const progress=Math.min(1,age/0.95);
          effect.ring.scale.setScalar(0.65+progress*0.9);
          effect.innerRing.scale.setScalar(0.55+progress*1.1);
          effect.ring.material.opacity=Math.max(0,1-progress);
          effect.innerRing.material.opacity=Math.max(0,.9-progress);
          effect.beam.material.opacity=Math.max(0,.24*(1-progress));
          effect.sparks.rotation.y=elapsed*1.8;
          effect.sparks.scale.setScalar(1+Math.sin(elapsed*13)*.08);
          if(age>1.05){
            effectsGroup.remove(effect.portal);
            disposeObject(effect.portal);
            teleportEffects.splice(i,1);
          }
        }

        if (projectileEffect) {
          const age = elapsed - projectileEffect.userData.startedAt;
          if (age <= projectileEffect.userData.duration) {
            const progress = THREE.MathUtils.smoothstep(age / projectileEffect.userData.duration, 0, 1);
            projectileEffect.position.lerpVectors(projectileEffect.userData.start, projectileEffect.userData.end, progress);
            const wobble = 1 + Math.sin(elapsed * 18) * 0.09;
            projectileEffect.scale.setScalar(projectileEffect.userData.size * wobble);
          } else {
            projectileEffect.visible = false;
          }
          if (impactEffect && age > projectileEffect.userData.duration) {
            const impactAge = age - projectileEffect.userData.duration;
            impactEffect.visible = impactAge < 0.42;
            impactEffect.scale.setScalar(0.7 + impactAge * 2.2);
            impactEffect.material.opacity = Math.max(0, 0.78 * (1 - impactAge / 0.42));
          }
          if (age > projectileEffect.userData.duration + 0.48) clearCombatEffects();
        }

        renderer.render(scene, camera);
        frame = requestAnimationFrame(animate);
      };
      animate();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      cleanup();
    };
  }, [mobile]);

  return <div style={{ position: "relative", width: "100%", height: fullscreen ? "100%" : mobile ? "min(58vh,440px)" : 450, minHeight: fullscreen ? 0 : mobile ? 320 : 380, overflow: "hidden", borderRadius: fullscreen ? 0 : 12, background: "linear-gradient(180deg,#b8cbd0,#4d86c8)", border: fullscreen ? "none" : "1px solid #d5e9f5" }}>
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
    <div style={{ position: "absolute", top: "max(12px, env(safe-area-inset-top))", left: "50%", transform: "translateX(-50%)", width: "min(54%,360px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {enemies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="enemy" />)}
    </div>
    <div style={{ position: "absolute", left: 8, bottom: "max(12px, env(safe-area-inset-bottom))", width: "min(49%,320px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {allies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="player" />)}
    </div>

    {(eventDisplayRef.current.isPlayingEvents ? (eventDisplayRef.current.eventText && eventDisplayRef.current.eventTextReady) : (showTurnAnnouncement && Number(turnNumber) > 0)) && <div style={{ position: "absolute", top: "calc(max(12px, env(safe-area-inset-top)) + 58px)", left: "50%", transform: "translateX(-50%)", width: "min(82%,560px)", minHeight: 29, padding: "6px 12px", borderRadius: 12, background: eventDisplayRef.current.isPlayingEvents ? "linear-gradient(135deg,rgba(29,43,66,.96),rgba(72,79,119,.96))" : "rgba(12,18,35,.82)", border: "1px solid rgba(255,224,166,.82)", boxShadow: "0 4px 16px #18213c88", color: "#fff8e9", textAlign: "center", fontSize: mobile ? 10 : 12, lineHeight: 1.25, fontWeight: 900, letterSpacing: ".04em", pointerEvents: "none", zIndex: 3, display: "grid", placeItems: "center" }}>{eventDisplayRef.current.isPlayingEvents ? eventDisplayRef.current.eventText : "TURNO " + Math.max(1,Number(turnNumber)||1)}</div>}
    {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#f2c18a", fontSize: 11, fontWeight: 900, letterSpacing: 2, background: "#100b0dcc" }}>PREPARAZIONE ARENA…</div>}
    {!loading && failedIds.length > 0 && <div style={{ position: "absolute", top: 35, left: 8, right: 8, textAlign: "center", color: "#ffd1b9", fontSize: 10, background: "#4b1718dd", padding: 6, borderRadius: 7 }}>Alcuni GLB non sono disponibili: controlla il registro modelli.</div>}
  </div>;
}