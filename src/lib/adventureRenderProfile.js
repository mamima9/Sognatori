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
    pixelRatio: Math.min(dpr, mobile ? (constrained ? 1 : 1.25) : (constrained ? 1.25 : 1.6)),
    shadowMapSize: mobile ? (constrained ? 512 : 768) : (constrained ? 1024 : 1536),
    maxFps: constrained ? 30 : (mobile ? 45 : 60),
    // Disable MSAA on constrained GPUs to reduce fill-rate and memory pressure.
    antialias: !constrained,
  };
}
