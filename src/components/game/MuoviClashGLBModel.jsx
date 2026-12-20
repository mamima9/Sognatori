import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { isAdventureGLBCharacter, loadAdventureGLBModel } from "@/lib/adventureGLBModels";

/**
 * Lightweight GLB preview for the cooperative Trust Trial battle field.
 * Uses the same centralized model registry and normalization as Adventure 3D.
 */
export default function BattleGLBModel({ character, side = "player", animationSignal = "", className = "", onFallback }) {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const signalRef = useRef(animationSignal);
  useEffect(() => { signalRef.current = animationSignal; }, [animationSignal]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !character) return undefined;
    let cancelled = false;
    let frame = 0;
    let renderer = null;
    let model = null;
    let observer = null;
    const scene = new THREE.Scene();
    scene.background = null;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    camera.position.set(0, 1.05, 4.25);
    camera.lookAt(0, 0.92, 0);
    scene.add(new THREE.HemisphereLight("#ffffff", "#7d806f", 2.0));
    const key = new THREE.DirectionalLight("#fff0d6", 2.2);
    key.position.set(-2.5, 4, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#b9d8ff", 0.85);
    fill.position.set(3, 2, -2);
    scene.add(fill);

    const resize = () => {
      if (!renderer || !host) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    const dispose = () => {
      if (model) {
        model.traverse((node) => {
          node.geometry?.dispose();
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.filter(Boolean).forEach((material) => {
            material.map?.dispose();
            material.dispose?.();
          });
        });
        scene.remove(model);
        model = null;
      }
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
        renderer = null;
      }
    };

    const characterId = character.originalId || character.id;
    if (!isAdventureGLBCharacter(characterId)) {
      setFailed(true);
      onFallback?.();
      return undefined;
    }

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      host.appendChild(renderer.domElement);
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(host);
    } catch (error) {
      setFailed(true);
      onFallback?.();
      dispose();
      return undefined;
    }

    loadAdventureGLBModel(characterId, { targetHeight: 1.95 }).then((loaded) => {
      if (cancelled) {
        loaded.traverse((node) => {
          node.geometry?.dispose();
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.filter(Boolean).forEach((material) => material.dispose?.());
        });
        return;
      }
      model = loaded;
      model.position.y = 0;
      scene.add(model);
      const bounds = new THREE.Box3().setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      camera.lookAt(0, 0.92, 0);
      setFailed(false);
      const clock = new THREE.Clock();
      const id = String(characterId || "").toLowerCase();
      let hash = 0;
      for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
      const type = String(character?.tipo || character?.fazione || "").toLowerCase();
      const archetype = /fuoco|demone|lava/.test(type) ? "fire" : /acqua|marino|mare|ghiaccio/.test(type) ? "water" : /natura|erba|bosco/.test(type) ? "nature" : /robot|metallo|tecnologia/.test(type) ? "robot" : /nuvola|aria|vento/.test(type) ? "air" : "spirit";
      const archetypeMotion = { fire: { rate: 1.28, sway: 0.052, tilt: 0.018 }, water: { rate: 0.58, sway: 0.045, tilt: 0.008 }, nature: { rate: 0.76, sway: 0.024, tilt: -0.006 }, robot: { rate: 0.42, sway: 0.012, tilt: 0 }, air: { rate: 0.92, sway: 0.065, tilt: -0.012 }, spirit: { rate: 0.82, sway: 0.032, tilt: 0.004 } };
      const motion = archetypeMotion[archetype];
      const profile = { rate: motion.rate + (hash % 31) / 100, sway: motion.sway + (hash % 13) / 1000, tilt: motion.tilt + ((hash % 9) - 4) * 0.004, phase: (hash % 628) / 100 };
      let previousSignal = "";
      let attackStarted = -10;
      const direction = side === "enemy" ? -1 : 1;
      const animate = () => {
        if (cancelled || !renderer) return;
        const elapsed = clock.getElapsedTime();
        model.userData.updateAnimation?.(elapsed, false);
        const signal = signalRef.current || "";
        if (signal && signal !== previousSignal && /attacc|colpis|lancia|mossa/i.test(signal) && signal.toLowerCase().includes(String(character?.nome || "").toLowerCase())) attackStarted = elapsed;
        previousSignal = signal;
        const attackAge = elapsed - attackStarted;
        const attacking = attackAge >= 0 && attackAge < 0.62;
        const pulse = attacking ? Math.sin(Math.PI * attackAge / 0.62) : 0;
        model.position.x = direction * pulse * (0.18 + (hash % 5) * 0.012);
        model.position.y = Math.sin(elapsed * profile.rate + profile.phase) * profile.sway + pulse * 0.045;
        model.rotation.y = Math.sin(elapsed * profile.rate * 0.8 + profile.phase) * 0.075 + direction * pulse * 0.10;
        model.rotation.z = profile.tilt + Math.sin(elapsed * profile.rate * 0.55 + profile.phase) * 0.018 - direction * pulse * 0.07;
        renderer.render(scene, camera);
        frame = requestAnimationFrame(animate);
      };
      animate();
    }).catch(() => {
      if (!cancelled) { setFailed(true); onFallback?.(); }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      dispose();
    };
  }, [character?.id, character?.originalId]);

  if (failed) return null;
  return <div ref={hostRef} className={className} aria-label={character?.nome || "Modello 3D"} />;
}
