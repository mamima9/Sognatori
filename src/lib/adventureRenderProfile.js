export function getAdventureRenderProfile({
  width = 1280,
  devicePixelRatio = 1,
  hardwareConcurrency,
  deviceMemory,
} = {}) {
  const viewportWidth = Number.isFinite(Number(width)) ? Number(width) : 1280;
  const dpr = Number.isFinite(Number(devicePixelRatio)) && Number(devicePixelRatio) > 0 ? Number(devicePixelRatio) : 1;
  const cores = Number(hardwareConcurrency), memory = Number(deviceMemory);
  const constrainedByMemory = Number.isFinite(memory) && memory > 0 && memory <= 4;
  const constrainedByCpu = Number.isFinite(cores) && cores > 0 && cores <= 4;
  const constrained = constrainedByMemory || constrainedByCpu, mobile = viewportWidth < 720;
  return {
    mobile, constrained,
    // Keep a useful render resolution on phones without allowing high-DPI
    // screens to multiply the pixel workload without bounds.
    pixelRatio: Math.min(dpr, mobile ? (constrained ? 1.15 : 1.5) : (constrained ? 1.35 : 1.85)),
    // Shadows remain enabled on mobile; smaller maps protect lower-end GPUs.
    shadowMapSize: mobile ? (constrained ? 512 : 1024) : (constrained ? 1024 : 1536),
    maxFps: constrained ? 30 : (mobile ? 45 : 60),
    // Antialiasing materially reduces the stair-stepped edges visible on phones.
    antialias: true,
  };
}
