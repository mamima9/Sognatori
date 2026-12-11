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
  const basalt = mat("#211d20");
  const basaltEdge = mat("#393033");
  const lava = mat("#ff5a16", 0.35, { emissive: "#ff3b08", emissiveIntensity: 2.2 });
  const ember = mat("#ffb347", 0.3, { emissive: "#ff6a1a", emissiveIntensity: 1.5 });
  const darkRed = mat("#4b1718");
  const gold = mat("#b77a38", 0.42, { metalness: 0.45 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.4, 0.65, 12), basalt);
  floor.position.y = -0.36;
  group.add(floor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(9.7, 0.16, 8, 64), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(9.45, 12), mat("#30272a"));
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
  const ambient = new THREE.HemisphereLight("#ffd6b0", "#241316", 1.25);
  scene.add(ambient);
  const key = new THREE.DirectionalLight("#ffe0bd", 2.2);
  key.position.set(-5, 11, 8);
  scene.add(key);
  const red = new THREE.PointLight("#ff4a19", 95, 24, 2);
  red.position.set(0, 3.4, -5);
  scene.add(red);
  const orange = new THREE.PointLight("#ff9a38", 80, 22, 2);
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
    scene.background = new THREE.Color("#100b0d");
    scene.fog = new THREE.Fog("#100b0d", 20, 42);
    const camera = new THREE.PerspectiveCamera(mobile ? 43 : 38, 1, 0.1, 70);
    camera.position.set(0, mobile ? 12.8 : 11.2, mobile ? 19 : 17);
    camera.lookAt(0, 0.8, 0);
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
      loadedModels.forEach(disposeObject);
      disposeObject(fightersGroup);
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
      renderer.toneMappingExposure = 1.15;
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
    Promise.all(allFighters.map(async ({ fighter, side }, index) => {
      const id = fighter.originalId || fighter.id;
      if (!isAdventureGLBCharacter(id)) throw new Error("GLB non configurato: " + id);
      const model = await loadAdventureGLBModel(id, { targetHeight: 2.5 });
      if (cancelled) { disposeObject(model); return; }
      const isAlly = side === "player";
      const sideIndex = allFighters.slice(0, index).filter((entry) => entry.side === side).length;
      model.position.set(isAlly ? -4.1 + sideIndex * 1.7 : 4.1 - sideIndex * 1.7, 0, isAlly ? 3.0 : -3.0);
      model.rotation.y = isAlly ? 0 : Math.PI;
      model.userData.baseY = 0;
      fightersGroup.add(model);
      loadedModels.push(model);
    })).then(() => {
      if (cancelled) return;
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
    }).catch((error) => {
      if (!cancelled) {
        console.error("Braciombra arena GLB load:", error);
        setFailedIds(allFighters.map(({ fighter }) => fighter.id));
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      cleanup();
    };
  }, [signature, mobile]);

  return <div style={{ position: "relative", width: "100%", height: mobile ? "min(48vh,390px)" : 430, minHeight: mobile ? 270 : 360, overflow: "hidden", borderRadius: 12, background: "radial-gradient(ellipse at 50% 48%,#54251b,#170e11 68%,#080709)", border: "1px solid #d88a4b88" }}>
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
