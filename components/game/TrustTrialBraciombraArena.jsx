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
  const group = new THREE.Group();
  scene.add(group);
  const mat = (color, roughness = 0.68, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const floorMat = mat("#283b9a", 0.32, { metalness: 0.22 });
  const floorTop = mat("#3656c9", 0.3, { metalness: 0.18 });
  const dark = mat("#171b48", 0.48, { metalness: 0.3 });
  const violet = mat("#6840c9", 0.38, { emissive: "#5125a8", emissiveIntensity: 0.55 });
  const cyan = mat("#49e9ef", 0.25, { emissive: "#19dbe8", emissiveIntensity: 1.65 });
  const gold = mat("#f6c56e", 0.3, { emissive: "#d78a37", emissiveIntensity: 0.85 });
  const white = mat("#e8f5ff", 0.38, { emissive: "#9bcfff", emissiveIntensity: 0.55 });
  const cloud = mat("#d8e6ff", 0.58);
  const pink = mat("#df83ed", 0.34, { emissive: "#9b43cf", emissiveIntensity: 0.7 });

  const addBox = (w, h, d, material, x, y, z, parent = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const addGlowRing = (radius, tube, material, x, y, z, scaleZ = 1) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 96), material);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, z);
    ring.scale.z = scaleZ;
    group.add(ring);
    return ring;
  };

  // Piattaforma ovale: campo originale Sognatori, con proporzioni da grande arena competitiva.
  const foundation = new THREE.Mesh(new THREE.CylinderGeometry(12.4, 12.8, 0.72, 96), dark);
  foundation.position.set(0, -0.48, -0.8);
  foundation.scale.z = 0.78;
  group.add(foundation);
  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(11.9, 0.34, 12, 96), cyan);
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.set(0, -0.05, -0.8);
  outerRim.scale.y = 0.78;
  group.add(outerRim);
  const court = new THREE.Mesh(new THREE.CylinderGeometry(10.75, 10.75, 0.22, 96), floorMat);
  court.position.set(0, -0.12, -0.8);
  court.scale.z = 0.79;
  group.add(court);
  const playingSurface = new THREE.Mesh(new THREE.CircleGeometry(10.45, 96), floorTop);
  playingSurface.rotation.x = -Math.PI / 2;
  playingSurface.position.set(0, 0.005, -0.8);
  playingSurface.scale.set(1, 0.79, 1);
  group.add(playingSurface);

  // Linee luminose del campo e sigillo centrale Sognatori.
  addGlowRing(5.15, 0.055, white, 0, 0.035, -0.8, 0.79);
  addGlowRing(1.65, 0.075, cyan, 0, 0.045, -0.8, 0.79);
  const midfield = new THREE.Mesh(new THREE.BoxGeometry(20.3, 0.025, 0.065), white);
  midfield.position.set(0, 0.04, -0.8);
  group.add(midfield);
  const emblem = new THREE.Group();
  emblem.position.set(0, 0.075, -0.8);
  const emblemOuter = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.075, 10, 64), gold);
  emblemOuter.rotation.x = Math.PI / 2;
  emblem.add(emblemOuter);
  const emblemInner = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.065, 10, 48), pink);
  emblemInner.rotation.x = Math.PI / 2;
  emblemInner.rotation.z = Math.PI / 2;
  emblem.add(emblemInner);
  const emblemCore = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), cloud);
  emblemCore.position.y = 0.08;
  emblem.add(emblemCore);
  group.add(emblem);

  // Gradinate e spalti a livelli: architettura fantasy Sognatori, non un campo sportivo generico.
  for (let tier = 0; tier < 4; tier++) {
    const z = -9.1 - tier * 0.78;
    const y = 1.05 + tier * 0.58;
    addBox(23.8 - tier * 0.8, 0.5, 0.72, tier % 2 ? violet : dark, 0, y, z);
    addBox(0.12, 0.12, 0.78, tier % 2 ? cyan : gold, 0, y + 0.28, z + 0.02);
  }
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 4; tier++) {
      const x = side * (10.4 + tier * 0.72);
      const y = 1.0 + tier * 0.58;
      const stand = addBox(0.72, 0.5, 17.5 - tier * 0.5, tier % 2 ? violet : dark, x, y, -0.9);
      stand.rotation.y = side * -0.08;
      addBox(0.78, 0.12, 0.12, cyan, x, y + 0.28, 7.2);
      addBox(0.78, 0.12, 0.12, gold, x, y + 0.28, -9.0);
    }
  }

  // Pubblico stilizzato in gradinata, realizzato con istanze leggere per mobile.
  const crowdGeometry = new THREE.SphereGeometry(0.105, 7, 6);
  const crowdMaterial = new THREE.MeshStandardMaterial({ roughness: 0.86, vertexColors: true });
  const crowdPositions = [];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 38; i++) {
      crowdPositions.push([-10.8 + i * 0.58, 1.55 + row * 0.58, -9.35 - row * 0.78]);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 22; i++) {
        crowdPositions.push([side * (10.75 + row * 0.7), 1.48 + row * 0.58, -7.8 + i * 0.62]);
      }
    }
  }
  const crowd = new THREE.InstancedMesh(crowdGeometry, crowdMaterial, crowdPositions.length);
  const dummy = new THREE.Object3D();
  const crowdPalette = ["#a9a0ff", "#72dce8", "#f4c778", "#e98de3", "#d9e8ff"];
  crowdPositions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(1, 1.15, 0.8);
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    crowd.setColorAt(i, new THREE.Color(crowdPalette[i % crowdPalette.length]));
  });
  group.add(crowd);

  // Grande portale scenico sul fondo, con energia e colori delle città Sognatori.
  const gateBack = addBox(8.6, 6.7, 0.55, dark, 0, 3.35, -12.2);
  const gateInset = addBox(6.7, 5.25, 0.16, violet, 0, 3.45, -11.86);
  const gateRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.22, 14, 72), gold);
  gateRing.position.set(0, 3.05, -11.55);
  group.add(gateRing);
  const gateInner = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.09, 10, 72), cyan);
  gateInner.position.set(0, 3.05, -11.48);
  group.add(gateInner);
  const portalGlow = new THREE.Mesh(
    new THREE.CircleGeometry(1.82, 48),
    new THREE.MeshBasicMaterial({ color: "#7a54ed", transparent: true, opacity: 0.32, side: THREE.DoubleSide })
  );
  portalGlow.position.set(0, 3.05, -11.42);
  group.add(portalGlow);

  // Schermo centrale e insegne: identità visiva Sognatori.
  addBox(10.2, 3.15, 0.48, dark, 0, 7.55, -12.25);
  addBox(9.55, 2.55, 0.12, violet, 0, 7.55, -11.97);
  const screenHalo = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.055, 8, 64), cyan);
  screenHalo.position.set(0, 7.55, -11.86);
  group.add(screenHalo);
  // Emblema nuvola astratto, senza dipendenze da texture esterne.
  const cloudPuffs = [[-0.42, 0], [0, 0.2], [0.42, 0], [0, -0.08]];
  cloudPuffs.forEach(([x, y], i) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(i === 3 ? 0.25 : 0.34, 16, 12), cloud);
    puff.position.set(x, 7.68 + y, -11.78);
    puff.scale.set(1.25, 0.82, 0.22);
    group.add(puff);
  });
  const bannerMaterial = mat("#8b55d9", 0.72, { emissive: "#51268e", emissiveIntensity: 0.35, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 3.4), bannerMaterial);
    banner.position.set(side * 10.1, 5.15, -8.7);
    banner.rotation.y = side * -0.12;
    group.add(banner);
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 32), gold);
    crest.position.set(side * 10.1, 5.55, -8.62);
    group.add(crest);
  }

  // Archi superiori, travi e fari da grande evento.
  const roofRing = new THREE.Mesh(new THREE.TorusGeometry(12.5, 0.2, 10, 96), violet);
  roofRing.rotation.x = Math.PI / 2;
  roofRing.position.set(0, 9.4, -1.2);
  roofRing.scale.y = 0.76;
  group.add(roofRing);
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 2.5;
    const beam = addBox(0.13, 8.8, 0.16, i % 2 ? violet : dark, x, 5.1, -8.2);
    beam.rotation.z = (i - 4) * 0.035;
  }
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.42), white);
    lamp.position.set(side * 8.7, 8.35, 1.0);
    lamp.rotation.z = side * -0.16;
    group.add(lamp);
    const light = new THREE.PointLight("#b9eaff", 34, 18, 2);
    light.position.set(side * 8.7, 8.0, 1.0);
    group.add(light);
  }

  scene.background = new THREE.Color("#111438");
  scene.fog = new THREE.Fog("#111438", 28, 58);
  scene.add(new THREE.HemisphereLight("#d9e4ff", "#17133c", 2.05));
  const keyLight = new THREE.DirectionalLight("#fff1d2", 2.55);
  keyLight.position.set(-7, 15, 9);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight("#8e9cff", 1.7);
  fillLight.position.set(8, 10, -8);
  scene.add(fillLight);
  const arenaGlow = new THREE.PointLight("#6254ff", 24, 30, 2);
  arenaGlow.position.set(0, 7, -8);
  scene.add(arenaGlow);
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

export default function TrustTrialBraciombraArena({ allies = [], enemies = [], mobile = false, currentEvent = null, eventKey = "" }) {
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
    const camera = new THREE.PerspectiveCamera(mobile ? 46 : 40, 1, 0.1, 100);
    // Inquadra entrambe le coppie anche sugli schermi stretti.
    camera.position.set(0, mobile ? 8.1 : 7.0, mobile ? 23.2 : 19.8);
    camera.lookAt(0, 1.85, -1.1);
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
        const formations = isAlly
          ? [[-3.8, 0, 4.0], [3.8, 0, 4.0]]
          : [[-3.8, 0, -4.35], [3.8, 0, -4.35]];
        const position = formations[sideIndex] || formations[0];
        model.position.set(...position);
        // Il fronte dei GLB è orientato verso -Z: gli alleati guardano il fondo,
        // i Custodi guardano verso la squadra avversaria.
        model.rotation.y = isAlly ? 0 : Math.PI;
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
              const size = 0.55 + Math.min(damage, 24) * 0.045;
              const orb = new THREE.Group();
              const core = new THREE.Mesh(
                new THREE.SphereGeometry(0.24, 24, 18),
                new THREE.MeshBasicMaterial({ color })
              );
              const glow = new THREE.Mesh(
                new THREE.SphereGeometry(0.39, 20, 16),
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
          model.scale.setScalar(1-ko*0.06);
          model.rotation.z=(model.userData.isAlly?1:-1)*ko*1.12;
          model.rotation.x=-ko*0.18;
          model.position.y = model.userData.baseY + Math.sin(elapsed * 1.8 + index * 1.2) * 0.025 - ko*0.42;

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

  return <div style={{ position: "relative", width: "100%", height: mobile ? "min(58vh,440px)" : 450, minHeight: mobile ? 320 : 380, overflow: "hidden", borderRadius: 12, background: "radial-gradient(ellipse at 50% 30%,#44318f 0%,#171638 72%,#0d1029 100%)", border: "1px solid #d5e9f5" }}>
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
    <div style={{ position: "absolute", top: 8, right: 8, width: "min(48%,300px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {enemies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="enemy" />)}
    </div>
    <div style={{ position: "absolute", left: 8, bottom: 8, width: "min(48%,300px)", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5, pointerEvents: "none" }}>
      {allies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="player" />)}
    </div>
    {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#f2c18a", fontSize: 11, fontWeight: 900, letterSpacing: 2, background: "#100b0dcc" }}>PREPARAZIONE ARENA…</div>}
    {!loading && failedIds.length > 0 && <div style={{ position: "absolute", top: 35, left: 8, right: 8, textAlign: "center", color: "#ffd1b9", fontSize: 10, background: "#4b1718dd", padding: 6, borderRadius: 7 }}>Alcuni GLB non sono disponibili: controlla il registro modelli.</div>}
  </div>;
}
