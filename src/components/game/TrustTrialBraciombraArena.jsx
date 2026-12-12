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
  const mat = (color, roughness = 0.86, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const basalt = mat("#51464a");
  const basaltEdge = mat("#756267");
  const lava = mat("#ff5a16", 0.35, { emissive: "#ff3b08", emissiveIntensity: 2.2 });
  const ember = mat("#ffb347", 0.3, { emissive: "#ff6a1a", emissiveIntensity: 1.5 });
  const darkRed = mat("#743333");
  const gold = mat("#b77a38", 0.42, { metalness: 0.45 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.4, 0.65, 12), basalt);
  floor.position.y = -0.36;
  group.add(floor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(9.7, 0.16, 8, 64), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(9.45, 12), mat("#625157", 0.92));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = -0.015;
  group.add(inner);
  // Cracked lava seams around the fighting platform.
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 2.0 + (i % 3) * 0.55), lava);
    seam.position.set(Math.cos(angle) * 7.7, 0.015, Math.sin(angle) * 7.7);
    seam.rotation.y = -angle;
    group.add(seam);
  }
  // Braciombra's broken basalt walls and ember-lit monoliths.
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const radius = 11.1;
    const height = 2.2 + (i % 3) * 0.7;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.7, height, 5), i % 2 ? basaltEdge : darkRed);
    pillar.position.set(Math.cos(angle) * radius, height / 2 - 0.05, Math.sin(angle) * radius);
    pillar.rotation.z = (i % 2 ? 1 : -1) * 0.08;
    group.add(pillar);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 + (i % 2) * 0.12), ember);
    flame.position.set(Math.cos(angle) * radius, height + 0.25, Math.sin(angle) * radius);
    group.add(flame);
  }
  // Two faction gates frame the opposite ends of the arena.
  for (const z of [-8.7, 8.7]) {
    const gate = new THREE.Group();
    gate.position.set(0, 0, z);
    group.add(gate);
    for (const x of [-2.7, 2.7]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.5), basaltEdge);
      post.position.set(x, 1.6, 0);
      gate.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.5, 0.55), darkRed);
    lintel.position.y = 3.2;
    gate.add(lintel);
    const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), ember);
    sigil.position.set(0, 3.85, 0);
    gate.add(sigil);
  }
  const ambient = new THREE.HemisphereLight("#fff1d8", "#514047", 2.15);
  scene.add(ambient);
  const key = new THREE.DirectionalLight("#fff1d8", 3.4);
  key.position.set(-5, 12, 9);
  scene.add(key);
  const red = new THREE.PointLight("#ff6a38", 115, 27, 2);
  red.position.set(0, 3.4, -5);
  scene.add(red);
  const orange = new THREE.PointLight("#ffc16b", 105, 25, 2);
  orange.position.set(0, 2.5, 5);
  scene.add(orange);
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
    <span style={{ display: "block", fontSize: 9, color, marginTop: 2 }}>{hp}/{max} HP</span>
  </div>;
}

export default function TrustTrialBraciombraArena({ allies = [], enemies = [], mobile = false }) {
  const hostRef = useRef(null);
  const [failedIds, setFailedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const allFighters = [...allies.map((fighter) => ({ fighter, side: "player" })), ...enemies.map((fighter) => ({ fighter, side: "enemy" }))].filter((entry) => entry.fighter);
  const signature = allFighters.map(({ fighter, side }) => side + ":" + (fighter.originalId || fighter.id)).join("|");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    let frame = 0;
    let renderer = null;
    let observer = null;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#302126");
    scene.fog = new THREE.Fog("#302126", 29, 58);
    const camera = new THREE.PerspectiveCamera(mobile ? 46 : 43, 1, 0.1, 90);
    camera.position.set(1.2, mobile ? 6.4 : 5.8, mobile ? 19.5 : 18.5);
    camera.lookAt(0, 1.05, 0);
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
        const model = await loadAdventureGLBModel(id, { targetHeight: 2.5 });
        if (cancelled) { disposeObject(model); return; }
        const isAlly = side === "player";
        const sideIndex = allFighters.slice(0, index).filter((entry) => entry.side === side).length;
        model.position.set(isAlly ? -3.8 + sideIndex * 1.55 : 3.8 - sideIndex * 1.55, 0, isAlly ? 2.35 - sideIndex * 0.75 : -2.35 + sideIndex * 0.75);
        // Gli alleati sono sul lato vicino e guardano i Custodi; i Custodi guardano gli alleati.\n        model.rotation.y = isAlly ? Math.PI * 0.75 : -Math.PI * 0.25;
        model.userData.baseY = 0;
        fightersGroup.add(model);
        loadedModels.push(model);
      } catch (error) {
        failed.push(fighter.id);
        console.warn("Braciombra arena: GLB non caricato", fighter.id, error);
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
          model.userData.updateAnimation?.(elapsed, false);
          model.position.y = model.userData.baseY + Math.sin(elapsed * 1.8 + index * 1.2) * 0.025;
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

  return <div style={{ position: "relative", width: "100%", height: mobile ? "min(52vh,410px)" : 450, minHeight: mobile ? 300 : 380, overflow: "hidden", borderRadius: 12, background: "radial-gradient(ellipse at 50% 42%,#9a6549,#49343a 70%,#21191f)", border: "1px solid #f1c58a99" }}>
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
    <div style={{ position: "absolute", top: 9, left: 10, right: 10, display: "flex", justifyContent: "space-between", pointerEvents: "none", gap: 8 }}>
      <span style={{ color: "#c5e8c6", fontSize: 9, fontWeight: 950, letterSpacing: 1, textShadow: "0 2px 5px #000" }}>SOGNATORI</span>
      <span style={{ color: "#ffb8a5", fontSize: 9, fontWeight: 950, letterSpacing: 1, textShadow: "0 2px 5px #000" }}>CUSTODI DI BRACIOMBRA</span>
    </div>
    <div style={{ position: "absolute", left: 8, right: 8, bottom: 8, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, pointerEvents: "none" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5 }}>{allies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="player" />)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 5 }}>{enemies.map((fighter) => <FighterTag key={fighter.id} fighter={fighter} side="enemy" />)}</div>
    </div>
    {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#f2c18a", fontSize: 11, fontWeight: 900, letterSpacing: 2, background: "#100b0dcc" }}>PREPARAZIONE ARENA DI BRACIOMBRA…</div>}
    {!loading && failedIds.length > 0 && <div style={{ position: "absolute", top: 35, left: 8, right: 8, textAlign: "center", color: "#ffd1b9", fontSize: 10, background: "#4b1718dd", padding: 6, borderRadius: 7 }}>Alcuni GLB non sono disponibili: controlla il registro modelli.</div>}
  </div>;
}
