export function getAdventureJoystickInput(dx, dy, maxRadius) {
  const radius = Number(maxRadius);
  if (!Number.isFinite(radius) || radius <= 0) return { x: 0, z: 0 };
  const x = Number(dx) || 0;
  const y = Number(dy) || 0;
  const length = Math.hypot(x, y);
  if (length < 0.0001) return { x: 0, z: 0 };
  const scale = length > radius ? radius / length : 1;
  return {
    x: (x * scale) / radius,
    // Pointer Y grows downwards: dragging the stick upward is negative Y,
    // matching the world's forward input (W / ArrowUp = -1).
    z: (y * scale) / radius,
  };
}

export function getCameraRelativeAdventureVector(inputX, inputZ, cameraAngle) {
  const x = Number(inputX) || 0;
  const z = Number(inputZ) || 0;
  const angle = Number(cameraAngle) || 0;
  const length = Math.hypot(x, z);
  if (length < 0.0001) return { x: 0, z: 0 };
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // Camera sits behind the avatar. Negative inputZ is forward (W / stick up).
  const worldX = x * cos + z * sin;
  const worldZ = -x * sin + z * cos;
  const worldLength = Math.hypot(worldX, worldZ);
  return { x: worldX / worldLength, z: worldZ / worldLength };
}
