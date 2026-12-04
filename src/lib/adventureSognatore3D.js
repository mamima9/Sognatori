/**
 * Builds a lightweight, genuinely volumetric voxel silhouette from a Sognatore
 * artwork. Pixel colors and silhouette come from the original individual art;
 * the depth extrusion makes the character readable from oblique camera angles.
 */
export function sampleSognatoreVoxelPixels(imageData, width, height, alphaThreshold = 48) {
  const pixels = [];
  if (!imageData || !imageData.data || width <= 0 || height <= 0) return pixels;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const alpha = imageData.data[offset + 3];
      if (alpha < alphaThreshold) continue;
      pixels.push({
        x, y,
        r: imageData.data[offset] / 255,
        g: imageData.data[offset + 1] / 255,
        b: imageData.data[offset + 2] / 255,
        alpha: alpha / 255,
      });
    }
  }
  return pixels;
}

export function getSognatoreAlphaBounds(imageData, width, height, alphaThreshold = 48) {
  if (!imageData?.data || width <= 0 || height <= 0) return null;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (imageData.data[(y * width + x) * 4 + 3] < alphaThreshold) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return maxX < minX ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

export function getSognatoreVoxelLayers(depth = 0.42) {
  const safeDepth = Number.isFinite(depth) && depth > 0 ? depth : 0.42;
  const thickness = safeDepth / 3;
  return [
    { id: "rear", z: -thickness, thickness, shade: 0.68 },
    { id: "core", z: 0, thickness, shade: 0.86 },
    { id: "front", z: thickness, thickness, shade: 1 },
  ];
}

export function createSognatoreVoxelModel(THREE, image, options = {}) {
  if (!THREE || !image) return null;
  const width = options.width || 28;
  const height = options.height || 36;
  const targetHeight = options.targetHeight || 2.15;
  const depth = options.depth || 0.16;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, width, height);
  const ratio = Math.min(width / (image.width || width), height / (image.height || height));
  const drawWidth = (image.width || width) * ratio;
  const drawHeight = (image.height || height) * ratio;
  context.imageSmoothingEnabled = false;
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  let pixels;
  try {
    const initialPixels = context.getImageData(0, 0, width, height);
    const bounds = getSognatoreAlphaBounds(initialPixels, width, height);
    if (!bounds) return null;
    // Remove transparent canvas padding so each Sognatore uses its own visible
    // silhouette area while preserving the original pixel-art edges.
    const cropped = document.createElement("canvas");
    cropped.width = width;
    cropped.height = height;
    const croppedContext = cropped.getContext("2d", { willReadFrequently: true });
    if (!croppedContext) return null;
    const scale = Math.min((width * 0.92) / bounds.width, (height * 0.92) / bounds.height);
    const outputWidth = bounds.width * scale;
    const outputHeight = bounds.height * scale;
    croppedContext.imageSmoothingEnabled = false;
    croppedContext.drawImage(canvas, bounds.x, bounds.y, bounds.width, bounds.height,
      (width - outputWidth) / 2, (height - outputHeight) / 2, outputWidth, outputHeight);
    pixels = sampleSognatoreVoxelPixels(croppedContext.getImageData(0, 0, width, height), width, height);
  } catch {
    return null;
  }
  if (!pixels.length) return null;

  const cell = targetHeight / height;
  const layers = getSognatoreVoxelLayers(depth);
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  const aspect = width / height;
  const modelWidth = targetHeight * aspect;
  const group = new THREE.Group();

  // Three aligned voxel slices give the artwork a readable front, shaded
  // side-wall and rear surface instead of one flat extruded slab.
  for (const layer of layers) {
    const geometry = new THREE.BoxGeometry(cell * 0.94, cell * 0.94, layer.thickness * 1.035);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02, vertexColors: true });
    const voxels = new THREE.InstancedMesh(geometry, material, pixels.length);
    pixels.forEach((pixel, index) => {
      transform.position.set(
        (pixel.x + 0.5 - width / 2) * cell,
        (height - pixel.y - 0.5) * cell,
        layer.z
      );
      transform.updateMatrix();
      voxels.setMatrixAt(index, transform.matrix);
      color.setRGB(pixel.r, pixel.g, pixel.b).multiplyScalar(layer.shade);
      voxels.setColorAt(index, color);
    });
    voxels.instanceMatrix.needsUpdate = true;
    if (voxels.instanceColor) voxels.instanceColor.needsUpdate = true;
    voxels.castShadow = true;
    voxels.receiveShadow = true;
    voxels.userData.depthLayer = layer.id;
    group.add(voxels);
  }
  group.userData.sognatoreVoxel = true;
  group.userData.voxelCount = pixels.length * layers.length;
  group.userData.sourcePixelCount = pixels.length;
  group.userData.depthLayers = layers.length;
  group.userData.modelWidth = modelWidth;
  group.position.y = 0;
  return group;
}

/**
 * Keep voxel counts bounded on touch devices while giving desktop artwork
 * enough samples to preserve finer pixel-art contours.
 */
export function getSognatoreVoxelQuality(viewportWidth) {
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 0;
  return width > 0 && width < 720
    ? { width: 28, height: 36, depth: 0.42 }
    : { width: 36, height: 46, depth: 0.42 };
}
