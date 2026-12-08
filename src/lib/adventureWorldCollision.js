const DEFAULT_RADIUS = 0.45;
const DEFAULT_STEP = 0.12;

function isBlocked(x, z, colliders, radius) {
  return colliders.some((collider) => {
    if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) return false;
    if (collider.type === "rect") {
      if (!Number.isFinite(collider.hw) || !Number.isFinite(collider.hd) || collider.hw < 0 || collider.hd < 0) return false;
      return Math.abs(x - collider.x) < collider.hw + radius &&
        Math.abs(z - collider.z) < collider.hd + radius;
    }
    if (!Number.isFinite(collider.r) || collider.r < 0) return false;
    return Math.hypot(x - collider.x, z - collider.z) < collider.r + radius;
  });
}

function getTotalPenetration(x,z,colliders,radius){
  return colliders.reduce((total,collider)=>{
    if(!collider||!Number.isFinite(collider.x)||!Number.isFinite(collider.z))return total;
    if(collider.type==="rect"){
      if(!Number.isFinite(collider.hw)||!Number.isFinite(collider.hd)||collider.hw<0||collider.hd<0)return total;
      const overlapX=collider.hw+radius-Math.abs(x-collider.x);
      const overlapZ=collider.hd+radius-Math.abs(z-collider.z);
      return total+(overlapX>0&&overlapZ>0?Math.min(overlapX,overlapZ):0);
    }
    if(!Number.isFinite(collider.r)||collider.r<0)return total;
    return total+Math.max(0,collider.r+radius-Math.hypot(x-collider.x,z-collider.z));
  },0);
}

/** Swept axis-separated movement prevents tunnelling and supports wall sliding. */
export function resolveAdventureWorldMovement(x, z, dx, dz, colliders = [], options = {}) {
  const radius = Number.isFinite(options.radius) ? options.radius : DEFAULT_RADIUS;
  const step = Number.isFinite(options.step) && options.step > 0 ? options.step : DEFAULT_STEP;
  const bounds = {
    minX: Number.isFinite(options.minX) ? options.minX : -Infinity,
    maxX: Number.isFinite(options.maxX) ? options.maxX : Infinity,
    minZ: Number.isFinite(options.minZ) ? options.minZ : -Infinity,
    maxZ: Number.isFinite(options.maxZ) ? options.maxZ : Infinity,
  };
  const distance = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(distance / step));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let nextX = x;
  let nextZ = z;

  for (let index = 0; index < steps; index += 1) {
    const candidateX = Math.max(bounds.minX, Math.min(bounds.maxX, nextX + stepX));
    const currentPenetrationX = getTotalPenetration(nextX,nextZ,colliders,radius);
    const candidatePenetrationX = getTotalPenetration(candidateX,nextZ,colliders,radius);
    if (!isBlocked(candidateX, nextZ, colliders, radius)
      || (currentPenetrationX>0&&candidatePenetrationX<currentPenetrationX-1e-4)) nextX = candidateX;

    const candidateZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, nextZ + stepZ));
    const currentPenetrationZ = getTotalPenetration(nextX,nextZ,colliders,radius);
    const candidatePenetrationZ = getTotalPenetration(nextX,candidateZ,colliders,radius);
    if (!isBlocked(nextX, candidateZ, colliders, radius)
      || (currentPenetrationZ>0&&candidatePenetrationZ<currentPenetrationZ-1e-4)) nextZ = candidateZ;
  }

  return { x: nextX, z: nextZ };
}

export function isAdventureWorldPositionBlocked(x, z, colliders = [], radius = DEFAULT_RADIUS) {
  return isBlocked(x, z, colliders, radius);
}
