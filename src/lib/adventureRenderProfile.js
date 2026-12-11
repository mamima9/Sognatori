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
    pixelRatio: Math.min(dpr, mobile ? (constrained ? 0.8 : 1) : (constrained ? 1.35 : 1.85)),
    // Mobile GPUs are more stable without real-time shadow maps in the open world.
    shadowMapSize: mobile ? 256 : (constrained ? 1024 : 1536),
    shadows: !mobile && !constrained,
    maxFps: constrained ? 24 : (mobile ? 30 : 60),
    // Disable MSAA on phones; the lower render resolution keeps the scene responsive.
    antialias: !mobile,
    powerPreference: mobile ? "low-power" : "high-performance",
  };
}
