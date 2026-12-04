/**
 * Lightweight 3D Sognatore cut-outs.
 *
 * The artwork is cleaned from a flat border background, traced into a real
 * silhouette and extruded as a single low-poly body. The original pixel art is
 * retained as a transparent, nearest-filtered face texture. No voxel cubes.
 */

export function sampleSognatoreVoxelPixels(imageData, width, height, alphaThreshold = 48) {
  const pixels = [];
  if (!imageData?.data || width <= 0 || height <= 0) return pixels;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const alpha = imageData.data[offset + 3];
      if (alpha < alphaThreshold) continue;
      pixels.push({ x, y, r: imageData.data[offset] / 255, g: imageData.data[offset + 1] / 255, b: imageData.data[offset + 2] / 255, alpha: alpha / 255 });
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
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
  }
  return maxX < minX ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** Remove only a uniform background connected to the image border. */
export function removeBorderConnectedBackground(imageData, width, height, tolerance = 42) {
  if (!imageData?.data || width <= 0 || height <= 0) return new Uint8ClampedArray();
  const output = new Uint8ClampedArray(imageData.data);
  const border = [];
  for (let x = 0; x < width; x += 1) { border.push([x, 0]); if (height > 1) border.push([x, height - 1]); }
  for (let y = 1; y < height - 1; y += 1) { border.push([0, y]); if (width > 1) border.push([width - 1, y]); }
  const bins = new Map();
  for (const [x, y] of border) {
    const i = (y * width + x) * 4;
    if (output[i + 3] < 48) continue;
    const key = [Math.round(output[i] / 32), Math.round(output[i + 1] / 32), Math.round(output[i + 2] / 32)].join(":");
    const entry = bins.get(key) || { count: 0, r: 0, g: 0, b: 0 };
    entry.count += 1; entry.r += output[i]; entry.g += output[i + 1]; entry.b += output[i + 2]; bins.set(key, entry);
  }
  const dominant = [...bins.values()].sort((a, b) => b.count - a.count)[0];
  const opaqueBorderCount = border.filter(([x, y]) => output[(y * width + x) * 4 + 3] >= 48).length;
  if (!dominant || dominant.count / Math.max(1, opaqueBorderCount) < 0.22) return output;
  const background = { r: dominant.r / dominant.count, g: dominant.g / dominant.count, b: dominant.b / dominant.count };
  const thresholdSquared = tolerance * tolerance;
  const visited = new Uint8Array(width * height);
  const queue = [];
  const matches = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const pixel = y * width + x, i = pixel * 4;
    if (visited[pixel] || output[i + 3] < 48) return false;
    const dr = output[i] - background.r, dg = output[i + 1] - background.g, db = output[i + 2] - background.b;
    return dr * dr + dg * dg + db * db <= thresholdSquared;
  };
  for (const [x, y] of border) if (matches(x, y)) { visited[y * width + x] = 1; queue.push([x, y]); }
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const [x, y] = queue[cursor];
    output[(y * width + x) * 4 + 3] = 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (matches(nx, ny)) { visited[ny * width + nx] = 1; queue.push([nx, ny]); }
    }
  }
  return output;
}

/** Trace clockwise outer contours of an alpha mask; enclosed holes are omitted. */
export function getSognatoreSilhouetteContours(imageData, width, height, alphaThreshold = 48) {
  if (!imageData?.data || width <= 0 || height <= 0) return [];
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i += 1) mask[i] = imageData.data[i * 4 + 3] >= alphaThreshold ? 1 : 0;
  const filled = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  const edges = [];
  const add = (x, y, nx, ny, direction) => edges.push({ x, y, nx, ny, direction });
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    if (!filled(x, y)) continue;
    if (!filled(x, y - 1)) add(x, y, x + 1, y, 0);
    if (!filled(x + 1, y)) add(x + 1, y, x + 1, y + 1, 1);
    if (!filled(x, y + 1)) add(x + 1, y + 1, x, y + 1, 2);
    if (!filled(x - 1, y)) add(x, y + 1, x, y, 3);
  }
  const key = (x, y) => x + "," + y;
  const outgoing = new Map();
  edges.forEach((edge, index) => {
    const start = key(edge.x, edge.y);
    if (!outgoing.has(start)) outgoing.set(start, []);
    outgoing.get(start).push(index);
  });
  const used = new Uint8Array(edges.length), contours = [];
  for (let startIndex = 0; startIndex < edges.length; startIndex += 1) {
    if (used[startIndex]) continue;
    const first = edges[startIndex], points = [{ x: first.x, y: first.y }];
    let currentIndex = startIndex, closed = false, guard = 0;
    while (guard++ <= edges.length + 2) {
      const edge = edges[currentIndex];
      if (used[currentIndex]) break;
      used[currentIndex] = 1;
      points.push({ x: edge.nx, y: edge.ny });
      if (edge.nx === first.x && edge.ny === first.y) { closed = true; break; }
      const candidates = (outgoing.get(key(edge.nx, edge.ny)) || []).filter((index) => !used[index]);
      if (!candidates.length) break;
      const turnRank = (direction) => ({ 1: 0, 0: 1, 3: 2, 2: 3 })[(direction - edge.direction + 4) % 4] ?? 4;
      candidates.sort((a, b) => turnRank(edges[a].direction) - turnRank(edges[b].direction));
      currentIndex = candidates[0];
    }
    if (!closed || points.length < 5) continue;
    points.pop();
    const simplified = points.filter((point, index) => {
      const previous = points[(index - 1 + points.length) % points.length];
      const next = points[(index + 1) % points.length];
      return (point.x - previous.x) * (next.y - point.y) !== (point.y - previous.y) * (next.x - point.x);
    });
    let area = 0;
    for (let i = 0; i < simplified.length; i += 1) {
      const a = simplified[i], b = simplified[(i + 1) % simplified.length];
      area += a.x * b.y - b.x * a.y;
    }
    if (area > 0 && simplified.length >= 3) contours.push(simplified);
  }
  const signedArea = (contour) => contour.reduce((sum, point, index) => { const next = contour[(index + 1) % contour.length]; return sum + point.x * next.y - next.x * point.y; }, 0) / 2;
  return contours.sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
}

export function getSognatoreModelQuality(viewportWidth) {
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 0;
  return width > 0 && width < 720
    ? { width: 32, height: 40, depth: 0.18 }
    : { width: 48, height: 60, depth: 0.22 };
}

export function createSognatoreExtrudedModel(THREE, image, options = {}) {
  if (!THREE || !image || typeof document === "undefined") return null;
  const width = options.width || 48, height = options.height || 60;
  const targetHeight = options.targetHeight || 2.15, depth = options.depth || 0.2;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, width, height);
  const ratio = Math.min((width * 0.88) / (image.width || width), (height * 0.88) / (image.height || height));
  const drawWidth = (image.width || width) * ratio, drawHeight = (image.height || height) * ratio;
  context.imageSmoothingEnabled = false;
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  let initial;
  try {
    initial = context.getImageData(0, 0, width, height);
    const cleaned = removeBorderConnectedBackground(initial, width, height);
    const cleanedImage = context.createImageData(width, height);
    cleanedImage.data.set(cleaned);
    context.putImageData(cleanedImage, 0, 0);
  } catch { return null; }
  const source = context.getImageData(0, 0, width, height);
  const bounds = getSognatoreAlphaBounds(source, width, height);
  if (!bounds) return null;
  const cropped = document.createElement("canvas");
  cropped.width = width; cropped.height = height;
  const croppedContext = cropped.getContext("2d", { willReadFrequently: true });
  if (!croppedContext) return null;
  const scale = Math.min((width * 0.9) / bounds.width, (height * 0.9) / bounds.height);
  const outputWidth = bounds.width * scale, outputHeight = bounds.height * scale;
  croppedContext.imageSmoothingEnabled = false;
  croppedContext.drawImage(canvas, bounds.x, bounds.y, bounds.width, bounds.height,
    (width - outputWidth) / 2, (height - outputHeight) / 2, outputWidth, outputHeight);
  const imageData = croppedContext.getImageData(0, 0, width, height);
  const contours = getSognatoreSilhouetteContours(imageData, width, height);
  if (!contours.length) return null;

  const pixels = sampleSognatoreVoxelPixels(imageData, width, height);
  const average = pixels.reduce((sum, pixel) => ({ r: sum.r + pixel.r, g: sum.g + pixel.g, b: sum.b + pixel.b }), { r: 0, g: 0, b: 0 });
  const divisor = Math.max(1, pixels.length);
  const sideColor = new THREE.Color().setRGB((average.r / divisor) * 0.62, (average.g / divisor) * 0.62, (average.b / divisor) * 0.62);
  const sideMaterial = new THREE.MeshStandardMaterial({ color: sideColor, roughness: 0.88, metalness: 0.01 });
  const faceMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, metalness: 0.01 });
  const group = new THREE.Group(), cell = targetHeight / height;
  for (const contour of contours) {
    const shape = new THREE.Shape();
    contour.forEach((point, index) => {
      const x = (point.x - width / 2) * cell;
      const y = (height / 2 - point.y) * cell;
      if (index === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    });
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, steps: 1, bevelEnabled: true, bevelSegments: 2,
      bevelSize: cell * 0.1, bevelThickness: cell * 0.1, curveSegments: 1,
    });
    geometry.translate(0, 0, -depth / 2);
    geometry.computeVertexNormals();
    const body = new THREE.Mesh(geometry, [faceMaterial, sideMaterial]);
    body.castShadow = true; body.receiveShadow = true;
    group.add(body);
  }
  const texture = new THREE.CanvasTexture(cropped);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  const face = new THREE.Mesh(new THREE.PlaneGeometry((width / height) * targetHeight, targetHeight),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide, depthWrite: false }));
  face.position.z = depth / 2 + 0.008;
  face.renderOrder = 2;
  group.add(face);
  const backFace = new THREE.Mesh(face.geometry.clone(), face.material);
  backFace.position.z = -depth / 2 - 0.008;
  backFace.rotation.y = Math.PI;
  backFace.renderOrder = 2;
  group.add(backFace);
  group.userData.sognatoreModel = true;
  group.userData.modelKind = "extruded-artwork-silhouette";
  group.userData.contourCount = contours.length;
  group.userData.depth = depth;
  group.userData.texture = texture;
  return group;
}

// Compatibility aliases for any legacy test harness still importing the old names.
export const createSognatoreVoxelModel = createSognatoreExtrudedModel;
export const getSognatoreVoxelQuality = getSognatoreModelQuality;
export function getSognatoreVoxelLayers(depth = 0.42) {
  const safeDepth = Number.isFinite(depth) && depth > 0 ? depth : 0.42;
  const thickness = safeDepth / 3;
  return [{ id: "rear", z: -thickness, thickness, shade: 0.68 }, { id: "core", z: 0, thickness, shade: 0.86 }, { id: "front", z: thickness, thickness, shade: 1 }];
}
