export function getAdventureJoystickInput(dx, dy, maxRadius) {
  const radius = Number(maxRadius);
  if (!Number.isFinite(radius) || radius <= 0) return { x: 0, z: 0 };
  const rawX = Number(dx), rawY = Number(dy);
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const length = Math.hypot(x, y);
  if (!Number.isFinite(length) || length < 0.0001) return { x: 0, z: 0 };
  const scale = length > radius ? radius / length : 1;
  return {
    x: (x * scale) / radius,
    // Pointer Y grows downwards: dragging the stick upward is negative Y,
    // matching the world's forward input (W / ArrowUp = -1).
    z: (y * scale) / radius,
  };
}

export function getCameraRelativeAdventureVector(inputX, inputZ, cameraAngle) {
  const rawX = Number(inputX), rawZ = Number(inputZ), rawAngle = Number(cameraAngle);
  const x = Number.isFinite(rawX) ? rawX : 0;
  const z = Number.isFinite(rawZ) ? rawZ : 0;
  const angle = Number.isFinite(rawAngle) ? rawAngle : 0;
  const length = Math.hypot(x, z);
  if (!Number.isFinite(length) || length < 0.0001) return { x: 0, z: 0 };
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // Camera sits behind the avatar. Negative inputZ is forward (W / stick up).
  const worldX = x * cos + z * sin;
  const worldZ = -x * sin + z * cos;
  const worldLength = Math.hypot(worldX, worldZ);
  if (!Number.isFinite(worldLength) || worldLength < 0.0001) return { x: 0, z: 0 };
  return { x: worldX / worldLength, z: worldZ / worldLength };
}
