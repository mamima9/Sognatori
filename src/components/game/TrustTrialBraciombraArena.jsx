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
  const material = (color, roughness = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const blue = material("#1764ee", 0.72);
  const blueEdge = material("#0e3fae", 0.85);
  const green = material("#238b43", 0.9);
  const white = material("#f5fbff", 0.7, { emissive: "#d9efff", emissiveIntensity: 0.12 });
  const metal = material("#66747b", 0.58, { metalness: 0.42 });
  const darkMetal = material("#303a43", 0.7, { metalness: 0.25 });
  const red = material("#f0444c", 0.35, { emissive: "#e51d36", emissiveIntensity: 1.15 });
  const glass = material("#a9d8e8", 0.22, { metalness: 0.15, transparent: true, opacity: 0.42 });

  // Campo rettangolare blu, con fascia verde e linee bianche in stile stadio Pokémon.
  const base = new THREE.Mesh(new THREE.BoxGeometry(25, 0.55, 27), green);
  base.position.set(0, -0.42, -1);
  group.add(base);
  const court = new THREE.Mesh(new THREE.BoxGeometry(20, 0.12, 22), blue);
  court.position.set(0, -0.1, -1);
  group.add(court);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(20.35, 0.08, 22.35), blueEdge);
  edge.position.set(0, -0.18, -1);
  group.add(edge);

  const line = (x, z, width, depth) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, depth), white);
    mesh.position.set(x, -0.025, z);
    group.add(mesh);
  };
  line(0, -12, 20, 0.12);
  line(0, 10, 20, 0.12);
  line(-10, -1, 0.12, 22);
  line(10, -1, 0.12, 22);
  line(0, -1, 20, 0.11);
  const centerCircle = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.055, 8, 48), white);
  centerCircle.rotation.x = Math.PI / 2;
  centerCircle.position.set(0, -0.018, -1);
  group.add(centerCircle);

  // Parete tecnologica sul fondo: pannelli metallici e portale rosso integrato.
  const wall = new THREE.Mesh(new THREE.BoxGeometry(25, 8, 0.65), metal);
  wall.position.set(0, 3.65, -14.5);
  group.add(wall);
  const wallInset = new THREE.Mesh(new THREE.BoxGeometry(19.5, 5.7, 0.12), darkMetal);
  wallInset.position.set(0, 3.65, -14.12);
  group.add(wallInset);
  for (let i = 0; i < 13; i++) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 4.9, 0.08), material(i % 2 ? "#52616b" : "#74818a", 0.7));
    panel.position.set(-8.1 + i * 1.35, 3.55, -14.02);
    group.add(panel);
    for (let j = 0; j < 3; j++) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), glass);
      bolt.position.set(-8.1 + i * 1.35, 1.65 + j * 1.7, -13.94);
      group.add(bolt);
    }
  }
  const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.8, 0.42), material("#c8d0d5", 0.42, { metalness: 0.55 }));
  portalFrame.position.set(6.7, 2.85, -13.72);
  group.add(portalFrame);
  const portalDark = new THREE.Mesh(new THREE.BoxGeometry(4.35, 4.95, 0.16), darkMetal);
  portalDark.position.set(6.7, 2.8, -13.46);
  group.add(portalDark);
  [-1, 1].forEach(side => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.13, 10, 48, Math.PI * 0.82), red);
    arc.position.set(6.7 + side * 0.7, 2.75, -13.32);
    arc.rotation.z = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(arc);
  });
  const portalTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.16), red);
  portalTop.position.set(6.7, 5.35, -13.3);
  group.add(portalTop);

  // Illuminazione neutra e molto più chiara, come un campo indoor televisivo.
  scene.background = new THREE.Color("#b8cbd0");
  scene.fog = new THREE.Fog("#b8cbd0", 35, 70);
  scene.add(new THREE.HemisphereLight("#ffffff", "#8298a6", 2.35));
  const key = new THREE.DirectionalLight("#fffdf2", 3.15);
  key.position.set(-6, 14, 8);
  scene.add(key);
  const fill = new THREE.DirectionalLight("#d9edff", 1.55);
  fill.position.set(8, 9, -8);
  scene.add(fill);
  return group;
}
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

export default function TrustTrialBraciombraArena({ allies = [], enemies = [], mobile = false }) {
  const hostRef = useRef(null);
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
    const loadedModels = [];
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
          ? [[-4.1, 0, 4.1], [4.1, 0, 4.1]]
          : [[-4.1, 0, -4.7], [4.1, 0, -4.7]];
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
        model.userData.koProgress = 0;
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
          model.userData.updateAnimation?.(elapsed, false);
        });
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

  return <div style={{ position: "relative", width: "100%", height: mobile ? "min(58vh,440px)" : 450, minHeight: mobile ? 320 : 380, overflow: "hidden", borderRadius: 12, background: "linear-gradient(180deg,#b8cbd0,#4d86c8)", border: "1px solid #d5e9f5" }}>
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
