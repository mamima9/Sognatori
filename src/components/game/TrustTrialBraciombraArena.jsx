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
  // DREAM NEXUS: arena verticale a due fronti, pensata prima per smartphone.
  const group = new THREE.Group();
  scene.add(group);
  const standard=(color,roughness=.55,metalness=.25,emissive=null)=>{
    const m=new THREE.MeshStandardMaterial({color,roughness,metalness});
    if(emissive){m.emissive=new THREE.Color(emissive);m.emissiveIntensity=.35;}
    return m;
  };
  const dark=standard("#090d22",.42,.65);
  const floor=standard("#17254a",.38,.55,"#182c70");
  const cyan=new THREE.MeshBasicMaterial({color:"#35e9df"});
  const violet=new THREE.MeshBasicMaterial({color:"#9c62ff"});
  const gold=new THREE.MeshBasicMaterial({color:"#ffd36b"});
  const addRing=(radius,tube,y,material,z=0)=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,10,120),material);
    ring.rotation.x=Math.PI/2;ring.position.set(0,y,z);group.add(ring);return ring;
  };
  // Piattaforma sospesa, senza spalti o cubi: due metà collegate dal nucleo.
  const base=new THREE.Mesh(new THREE.CylinderGeometry(10.8,11.4,.72,96),dark);
  base.scale.z=1.28;base.position.y=-.55;group.add(base);
  const deck=new THREE.Mesh(new THREE.CylinderGeometry(10.45,10.7,.22,96),floor);
  deck.scale.z=1.28;deck.position.y=-.08;group.add(deck);
  addRing(10.42,.16,.06,cyan);
  addRing(9.92,.055,.09,violet);
  // Due piattaforme di ingresso, una per squadra.
  [-1,1].forEach((side)=>{
    const z=side*6.25;
    const pad=new THREE.Mesh(new THREE.CylinderGeometry(4.5,4.7,.16,8),standard(side<0?"#25184b":"#123d43",.32,.62));
    pad.position.set(0,.08,z);pad.scale.set(1.05,.55,1.12);group.add(pad);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(4.15,.075,8,64),side<0?violet:cyan);
    rim.rotation.x=Math.PI/2;rim.position.set(0,.2,z);rim.scale.z=1.12;group.add(rim);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const node=new THREE.Mesh(new THREE.SphereGeometry(.11,12,10),side<0?violet:cyan);
      node.position.set(Math.cos(a)*4.35,.24,z+Math.sin(a)*4.6);group.add(node);
    }
  });
  // Nucleo energetico centrale, basso e trasparente per non coprire i combattenti.
  const core=new THREE.Mesh(new THREE.OctahedronGeometry(1.15,1),new THREE.MeshBasicMaterial({color:"#8c55ff",wireframe:true,transparent:true,opacity:.62}));
  core.position.set(0,1.15,0);group.add(core);
  const coreGlow=new THREE.PointLight("#8255ff",18,16);coreGlow.position.set(0,2,0);group.add(coreGlow);
  // Portali verticali ai due estremi: viola per i Custodi, turchese per gli alleati.
  [-1,1].forEach(side=>{
    const z=side*10.15;
    const arch=new THREE.Mesh(new THREE.TorusGeometry(2.6,.12,12,64),side<0?violet:cyan);
    arch.position.set(0,2.4,z);group.add(arch);
    const glow=new THREE.PointLight(side<0?"#9b62ff":"#35e9df",12,13);
    glow.position.set(0,3,z);group.add(glow);
  });
  // Fondo cosmico con linee di prospettiva e particelle luminose.
  const stars=[];
  for(let i=0;i<90;i++){
    const a=i*2.399;
    const radius=7+(i%13)*.72;
    const star=new THREE.Mesh(new THREE.SphereGeometry(.035+(i%3)*.018,6,6),i%2?cyan:violet);
    star.position.set(Math.cos(a)*radius,1.5+(i%7)*.55,Math.sin(a)*radius*.72);
    group.add(star);stars.push(star);
  }
  scene.background=new THREE.Color("#070b1c");
  scene.fog=new THREE.Fog("#070b1c",24,52);
  scene.add(new THREE.HemisphereLight("#b9c9ff","#080d22",1.75));
  const key=new THREE.DirectionalLight("#f4f2ff",2.7);key.position.set(-5,15,9);scene.add(key);
  const fill=new THREE.DirectionalLight("#55e9df",1.5);fill.position.set(8,9,-7);scene.add(fill);
  const warm=new THREE.PointLight("#b66cff",12,25);warm.position.set(0,7,0);scene.add(warm);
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
    camera.position.set(0, mobile ? 7.1 : 6.2, mobile ? 21.2 : 18.8);
    camera.lookAt(0, 1.15, -1.0);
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
    const cleanup = () => {
      disposeObject(scene);
      if (renderer) {
        renderer.dispose();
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
          ? [[-2.35, 0, 4.1], [2.35, 0, 4.1]]
          : [[-3.15, 0, -4.7], [3.15, 0, -4.7]];
        const position = formations[sideIndex] || formations[0];
        model.position.set(...position);
        // Ruota tutti e quattro i modelli di 180° rispetto all'orientamento attuale.
        model.rotation.y = isAlly ? Math.PI : 0;
        model.userData.baseY = 0;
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
    <div style={{ position: "absolute", top: "max(12px, env(safe-area-inset-top))", left: "50%", transform: "translateX(-50%)", width: "min(48%,340px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {enemies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="enemy" />)}
    </div>
    <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: "max(12px, env(safe-area-inset-bottom))", width: "min(48%,300px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {allies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="player" />)}
    </div>
    {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#f2c18a", fontSize: 11, fontWeight: 900, letterSpacing: 2, background: "#100b0dcc" }}>PREPARAZIONE ARENA…</div>}
    {!loading && failedIds.length > 0 && <div style={{ position: "absolute", top: 35, left: 8, right: 8, textAlign: "center", color: "#ffd1b9", fontSize: 10, background: "#4b1718dd", padding: 6, borderRadius: 7 }}>Alcuni GLB non sono disponibili: controlla il registro modelli.</div>}
  </div>;
}
