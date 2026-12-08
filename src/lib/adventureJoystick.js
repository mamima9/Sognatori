export function getAdventureJoystickInput(dx, dy, maxRadius, deadZone = 0.04) {
  const radius = Number(maxRadius);
  if (!Number.isFinite(radius) || radius <= 0) return { x: 0, z: 0 };
  const rawX = Number(dx), rawY = Number(dy);
  // Pointer coordinates are one vector: if either axis is corrupt, reject
  // the complete sample instead of allowing unintended one-axis movement.
  if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return { x: 0, z: 0 };
  const x = rawX;
  const y = rawY;
  const length = Math.hypot(x, y);
  if (!Number.isFinite(length) || length < 0.0001) return { x: 0, z: 0 };
  const normalizedLength = Math.min(1, length / radius);
  const requestedDeadZone = Number(deadZone);
  const safeDeadZone = Number.isFinite(requestedDeadZone) ? Math.max(0, Math.min(0.25, requestedDeadZone)) : 0.04;
  if (normalizedLength <= safeDeadZone) return { x: 0, z: 0 };
  const scale = length > radius ? radius / length : 1;
  const response = (normalizedLength - safeDeadZone) / (1 - safeDeadZone);
  const magnitude = normalizedLength > 1 ? 1 : response;
  const directionScale = magnitude / length;
  return {
    x: x * directionScale,
    // Pointer Y grows downwards: dragging the stick upward is negative Y,
    // matching the world's forward input (W / ArrowUp = -1).
    z: y * directionScale,
  };
}

export function getCameraRelativeAdventureVector(inputX, inputZ, cameraAngle) {
  const rawX = Number(inputX), rawZ = Number(inputZ), rawAngle = Number(cameraAngle);
  // Reject the whole movement vector if either axis is corrupt; silently
  // retaining the other axis could move the avatar after a broken pointer event.
  if (!Number.isFinite(rawX) || !Number.isFinite(rawZ)) return { x: 0, z: 0 };
  const x = rawX;
  const z = rawZ;
  const angle = Number.isFinite(rawAngle) ? rawAngle : 0;
  const length = Math.hypot(x, z);
  if (!Number.isFinite(length) || length < 0.0001) return { x: 0, z: 0 };
  // Clamp combined keyboard/touch input to the unit circle without erasing
  // analog magnitude: a half-tilted stick must move at half speed.
  const scale = length > 1 ? 1 / length : 1;
  const normalizedX = x * scale;
  const normalizedZ = z * scale;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // Camera sits behind the avatar. Negative inputZ is forward (W / stick up).
  const rotatedX = normalizedX * cos + normalizedZ * sin;
  const rotatedZ = -normalizedX * sin + normalizedZ * cos;
  const rotatedLength = Math.hypot(rotatedX, rotatedZ);
  const outputScale = rotatedLength > 1 ? 1 / rotatedLength : 1;
  return { x: rotatedX * outputScale, z: rotatedZ * outputScale };
}
