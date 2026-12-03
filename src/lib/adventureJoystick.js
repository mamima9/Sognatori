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
