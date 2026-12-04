export function getAdventureCameraDragDelta(previous, current, sensitivity = { yaw: 0.008, pitch: 0.006 }) {
  const dx = Number(current?.clientX) - Number(previous?.x);
  const dy = Number(current?.clientY) - Number(previous?.y);
  const yawScale = Number(sensitivity?.yaw);
  const pitchScale = Number(sensitivity?.pitch);
  if (![dx, dy, yawScale, pitchScale].every(Number.isFinite)) return { yaw: 0, pitch: 0 };
  return { yaw: dx * yawScale, pitch: -dy * pitchScale };
}

export function isAdventureCameraDrag(start, current, threshold = 8) {
  const dx = Number(current?.clientX) - Number(start?.startX);
  const dy = Number(current?.clientY) - Number(start?.startY);
  const limit = Number(threshold);
  if (![dx, dy, limit].every(Number.isFinite) || limit < 0) return false;
  return Math.hypot(dx, dy) > limit;
}
