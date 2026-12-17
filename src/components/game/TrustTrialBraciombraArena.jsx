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
  const cloudMat=new THREE.MeshStandardMaterial({color:"#e9edff",roughness:1,transparent:true,opacity:.36});
  const skyGlow=new THREE.MeshBasicMaterial({color:"#fff0c9"});
  const addPedestal=(x,z,y,scale=1)=>{
    const pedestal=new THREE.Group();pedestal.position.set(x,y,z);pedestal.scale.setScalar(scale);group.add(pedestal);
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
  addPedestal(-2.35,5.25,.0,.88);addPedestal(2.35,5.25,.0,.88);
  addPedestal(-2.35,-5.15,2.25,.88);addPedestal(2.35,-5.15,2.25,.88);
  // Colonne ioniche semplificate e architravi ai lati, come un tempio sospeso.
  [-1,1].forEach(side=>{
    for(let i=0;i<3;i++){
      const x=side*(8.1+i*.35),z=-6.5+i*4.8;
      const column=new THREE.Mesh(new THREE.CylinderGeometry(.32,.43,7.2,12),marble);column.position.set(x,3.35,z);group.add(column);
      const capital=new THREE.Mesh(new THREE.BoxGeometry(1.05,.34,1.05),gold);capital.position.set(x,7.05,z);group.add(capital);
      const baseTrim=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.22,12),gold);baseTrim.position.set(x,-.15,z);group.add(baseTrim);
    }
    const beam=new THREE.Mesh(new THREE.BoxGeometry(.48,.5,16),gold);beam.position.set(side*8.15,7.45,-1);group.add(beam);
  });
  // Tempio lontano oltre le nuvole.
  const temple=new THREE.Group();temple.position.set(0,5.1,-13);group.add(temple);
  const templeBase=new THREE.Mesh(new THREE.BoxGeometry(7,.5,2.5),marble);templeBase.position.y=0;temple.add(templeBase);
  for(let i=0;i<6;i++){const col=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,2.5,10),gold);col.position.set(-2.7+i*1.08,1.45,.65);temple.add(col);}
  const roof=new THREE.Mesh(new THREE.ConeGeometry(4.2,1.45,3),marble);roof.rotation.y=Math.PI/2;roof.position.set(0,3.35,.5);temple.add(roof);
  // Nuvole stratificate e ciuffi volumetrici.
  for(let i=0;i<42;i++){
    const angle=i*2.399,r=9+(i%7)*1.15;
    const cloud=new THREE.Mesh(new THREE.SphereGeometry(.8+(i%4)*.24,10,8),cloudMat);
    cloud.scale.set(1.5,.55,1);cloud.position.set(Math.cos(angle)*r,-.15+(i%3)*.2,Math.sin(angle)*r*.72);group.add(cloud);
  }
  scene.background=new THREE.Color("#9ab8e9");
  scene.fog=new THREE.Fog("#d4e2ff",25,55);
  scene.add(new THREE.HemisphereLight("#fff5df","#7886b5",2.0));
  const sun=new THREE.DirectionalLight("#fff0cf",3.1);sun.position.set(-7,16,8);scene.add(sun);
  const fill=new THREE.DirectionalLight("#b5d7ff",1.65);fill.position.set(8,10,-8);scene.add(fill);
  const glow=new THREE.PointLight("#ffd98b",16,30);glow.position.set(0,8,-8);scene.add(glow);
  return group;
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

export default function TrustTrialBraciombraArena({ allies = [], enemies = [], mobile = false, fullscreen = false, currentEvent = null, eventKey = "" }) {
  const hostRef = useRef(null);
  const visualEventRef = useRef({ event: currentEvent, key: eventKey });
  visualEventRef.current = { event: currentEvent, key: eventKey };
  const [failedIds, setFailedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const allFighters = [...allies.map((fighter) => ({ fighter, side: "player" })), ...enemies.map((fighter) => ({ fighter, side: "enemy" }))].filter((entry) => entry.fighter);
  const signature = allFighters.map(({ fighter, side }) => side + ":" + (fighter.originalId || fighter.id)).join("|");
  const fighterStateRef = useRef(new Map());
  fighterStateRef.current = new Map(allFighters.map(({fighter})=>[fighter.id,{hp:Number(fighter.hp)||0,fainted:Boolean(fighter.fainted)}]));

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
    makeArena(scene);
    const fightersGroup = new THREE.Group();
    scene.add(fightersGroup);
    const effectsGroup = new THREE.Group();
    scene.add(effectsGroup);
    const loadedModels = [];
    let lastVisualEventKey = "";
    let projectileEffect = null;
    let impactEffect = null;
    const clearCombatEffects = () => {
      [projectileEffect, impactEffect].filter(Boolean).forEach((object) => {
        effectsGroup.remove(object);
        disposeObject(object);
      });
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
      renderer.toneMappingExposure = 1.38;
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
    const failed = [];
    Promise.all(allFighters.map(async ({ fighter, side }, index) => {
      try {
        const id = fighter.originalId || fighter.id;
        if (!isAdventureGLBCharacter(id)) throw new Error("GLB non configurato: " + id);
        const model = await loadAdventureGLBModel(id, { targetHeight: mobile ? 2.25 : 2.5 });
        if (cancelled) { disposeObject(model); return; }
        const isAlly = side === "player";
        const sideIndex = allFighters.slice(0, index).filter((entry) => entry.side === side).length;
        // Due coppie leggibili e simmetriche: nessun modello ai margini o sovrapposto.
        // Coppie più compatte: gli alleati sono ravvicinati tra loro,
        // mentre i Custodi mantengono un po' più spazio per non sovrapporsi.
        const formations = isAlly
          ? [[-2.35, 1.42, 5.25], [2.35, 1.42, 5.25]]
          : [[-2.35, 3.67, -5.15], [2.35, 3.67, -5.15]];
        const position = formations[sideIndex] || formations[0];
        // Sposta l'intera formazione di circa il 20% verso sinistra, mantenendo
        // invariata la distanza relativa tra i quattro Sognatori.
        position[0] -= 2.1;
        model.position.set(...position);
        // Ruota tutti e quattro i modelli di 180° rispetto all'orientamento attuale.
        model.rotation.y = isAlly ? Math.PI : 0;
        model.userData.baseY = position[1];
        model.userData.baseRotationZ = 0;
        model.userData.isAlly = isAlly;
        fightersGroup.add(model);
        model.userData.fighterId = fighter.id;
        model.userData.factionColor = factionColor(fighter);
        model.userData.koProgress = 0;

        // Barriera energetica: resta attiva per tutta la visualizzazione dell'azione Proteggi.
        const shieldMaterial = new THREE.MeshBasicMaterial({
          color: model.userData.factionColor,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), shieldMaterial);
        shield.scale.set(1.02, 1.48, 0.92);
        shield.position.y = 1.2;
        shield.visible = false;
        model.add(shield);
        const shieldRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.05, 0.045, 8, 36),
          new THREE.MeshBasicMaterial({ color: model.userData.factionColor, transparent: true, opacity: 0.78 })
        );
        shieldRing.rotation.x = Math.PI / 2;
        shieldRing.position.y = 0.08;
        shieldRing.visible = false;
        model.add(shieldRing);
        model.userData.shieldMesh = shield;
        model.userData.shieldRing = shieldRing;
        loadedModels.push(model);
      } catch (error) {
        failed.push(fighter.id);
        console.warn("Arena 3D: GLB non caricato", fighter.id, error);
      }
    })).then(() => {
      if (cancelled) return;
      setFailedIds(failed);
      setLoading(false);
      const clock = new THREE.Clock();
      const animate = () => {
        if (cancelled || !renderer) return;
        const elapsed = clock.getElapsedTime();
        const visual = visualEventRef.current || {};
        const visualEvent = visual.event;
        const visualKey = visual.key || "";
        if (visualKey && visualKey !== lastVisualEventKey) {
          lastVisualEventKey = visualKey;
          clearCombatEffects();
          if (visualEvent?.kind === "switch") {
            const incomingModel = loadedModels.find((model) => model.userData.fighterId === visualEvent.incomingId);
            if (incomingModel) {
              incomingModel.userData.switchStartedAt = elapsed;
              incomingModel.scale.setScalar(0.08);
              incomingModel.position.y = incomingModel.userData.baseY - 1.15;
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

        loadedModels.forEach((model, index) => {
          const fighterState=fighterStateRef.current.get(model.userData.fighterId);
          const isDefeated=Boolean(fighterState?.fainted);
          // Il KO è una vera caduta: il modello resta in scena per tutta la
          // battuta "RIBALTATO" e viene rimosso solo quando il frame d'ingresso
          // del sostituto aggiorna la formazione.
          model.userData.koProgress=THREE.MathUtils.damp(model.userData.koProgress,isDefeated?1:0,3.8,1/60);
          const ko=model.userData.koProgress;
          model.visible=true;
          const switchAge = model.userData.switchStartedAt == null ? 1 : Math.max(0, Math.min(1, (elapsed - model.userData.switchStartedAt) / 0.72));
          const switchEase = switchAge * switchAge * (3 - 2 * switchAge);
          model.scale.setScalar((0.08 + 0.92 * switchEase) * (1-ko*0.06));
          const idleBob = Math.sin(elapsed * 1.8 + index * 1.2) * 0.025;
          const switchOffset = model.userData.switchStartedAt != null && switchAge < 1
            ? -1.15 * (1 - switchEase) + Math.sin(switchAge * Math.PI) * 0.22
            : 0;
          model.rotation.z=(model.userData.isAlly?1:-1)*ko*1.12;
          model.rotation.x=-ko*0.18;
          model.position.y = model.userData.baseY + idleBob + switchOffset - ko*0.42;

          const shieldActive = visualEvent?.kind === "protect" && visualEvent.actorId === model.userData.fighterId;
          const shield = model.userData.shieldMesh;
          const shieldRing = model.userData.shieldRing;
          if (shield && shieldRing) {
            shield.visible = shieldActive;
            shieldRing.visible = shieldActive;
            if (shieldActive) {
              const pulse = 1 + Math.sin(elapsed * 8) * 0.045;
              shield.scale.set(1.02 * pulse, 1.48 * pulse, 0.92 * pulse);
              shield.material.opacity = 0.12 + (Math.sin(elapsed * 8) + 1) * 0.035;
              shieldRing.rotation.z = elapsed * 1.3;
            }
          }
          model.userData.updateAnimation?.(elapsed, false);
        });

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
  }, [signature, mobile]);

  return <div style={{ position: "relative", width: "100%", height: fullscreen ? "100%" : mobile ? "min(58vh,440px)" : 450, minHeight: fullscreen ? 0 : mobile ? 320 : 380, overflow: "hidden", borderRadius: fullscreen ? 0 : 12, background: "linear-gradient(180deg,#b8cbd0,#4d86c8)", border: fullscreen ? "none" : "1px solid #d5e9f5" }}>
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
    <div style={{ position: "absolute", top: "max(12px, env(safe-area-inset-top))", left: "50%", transform: "translateX(-50%)", width: "min(54%,360px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {enemies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="enemy" />)}
    </div>
    <div style={{ position: "absolute", left: 8, bottom: "max(12px, env(safe-area-inset-bottom))", width: "min(49%,320px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {allies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="player" />)}
    </div>
    {currentEvent && (() => {
      const eventText = currentEvent.message || currentEvent.text || currentEvent.description || currentEvent.label || currentEvent.title ||
        (currentEvent.kind === "attack" ? "ATTACCO IN CORSO" : currentEvent.kind === "switch" ? "CAMBIO IN CORSO" : currentEvent.kind === "protect" ? "PROTEZIONE ATTIVA" : "");
      return eventText ? <div key={eventKey || eventText} style={{ position: "absolute", top: "calc(max(12px, env(safe-area-inset-top)) + 58px)", left: "50%", transform: "translateX(-50%)", width: "min(72%,440px)", padding: "7px 12px", borderRadius: 10, background: "linear-gradient(135deg,rgba(37,34,65,.94),rgba(92,54,112,.92))", border: "1px solid rgba(255,224,166,.9)", boxShadow: "0 4px 16px #18213c88", color: "#fff8e9", textAlign: "center", fontSize: mobile ? 11 : 13, lineHeight: 1.3, fontWeight: 800, letterSpacing: ".02em", pointerEvents: "none", zIndex: 3 }}>{eventText}</div> : null;
    })()}
    {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#f2c18a", fontSize: 11, fontWeight: 900, letterSpacing: 2, background: "#100b0dcc" }}>PREPARAZIONE ARENA…</div>}
    {!loading && failedIds.length > 0 && <div style={{ position: "absolute", top: 35, left: 8, right: 8, textAlign: "center", color: "#ffd1b9", fontSize: 10, background: "#4b1718dd", padding: 6, borderRadius: 7 }}>Alcuni GLB non sono disponibili: controlla il registro modelli.</div>}
  </div>;
}
