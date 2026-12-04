export const ADVENTURE_CAMERA_PITCH_LIMITS = Object.freeze({ min: 0.14, max: 1.18, initial: 0.52 });

export function clampAdventureCameraPitch(pitch, limits = ADVENTURE_CAMERA_PITCH_LIMITS) {
  const value = Number.isFinite(pitch) ? pitch : limits.initial;
  return Math.max(limits.min, Math.min(limits.max, value));
}

export function getAdventureCameraOffset(yaw, pitch, distance = 7.5) {
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safePitch = clampAdventureCameraPitch(pitch);
  const safeDistance = Number.isFinite(distance) && distance > 0 ? distance : 7.5;
  const horizontal = Math.cos(safePitch) * safeDistance;
  return {
    x: Math.sin(safeYaw) * horizontal,
    y: Math.sin(safePitch) * safeDistance,
    z: Math.cos(safeYaw) * horizontal,
  };
}
