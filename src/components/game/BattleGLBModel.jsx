import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { isAdventureGLBCharacter, loadAdventureGLBModel } from "@/lib/adventureGLBModels";

/**
 * Lightweight GLB preview for the cooperative Trust Trial battle field.
 * Uses the same centralized model registry and normalization as Adventure 3D.
 */
export default function BattleGLBModel({ character, className = "", onFallback }) {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);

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
      const animate = () => {
        if (cancelled || !renderer) return;
        const elapsed = clock.getElapsedTime();
        model.userData.updateAnimation?.(elapsed, false);
        model.rotation.y = Math.sin(elapsed * 0.55) * 0.10;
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
  }, [character?.id, character?.originalId, onFallback]);

  if (failed) return null;
  return <div ref={hostRef} className={className} aria-label={character?.nome || "Modello 3D"} />;
}
