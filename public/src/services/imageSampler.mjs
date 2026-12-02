/**
 * Client-Side Service: Image Dominant Palette Extractor.
 * Samples pixels on a bounded offscreen Canvas (max 96x96) and runs fast
 * deterministic k-means quantization so uploaded photos stay 100% local & private.
 */
import { rgbToHex } from "../domain/colorMath.mjs";

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB safety cap

export function extractDominantColorsFromPixels(rgbaData, k = 4) {
  const samples = [];
  for (let i = 0; i < rgbaData.length; i += 4) {
    const a = rgbaData[i + 3];
    if (a < 180) continue;
    samples.push([rgbaData[i], rgbaData[i + 1], rgbaData[i + 2]]);
  }
  if (samples.length === 0) return [];

  // Deterministic evenly-spaced seed selection
  const centroids = [];
  const step = Math.max(1, Math.floor(samples.length / k));
  for (let i = 0; i < k && i * step < samples.length; i++) {
    centroids.push([...samples[i * step]]);
  }

  // 8 fast k-means iterations
  for (let iter = 0; iter < 8; iter++) {
    const sums = centroids.map(() => [0, 0, 0, 0]);
    for (const px of samples) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const dr = px[0] - centroids[c][0];
        const dg = px[1] - centroids[c][1];
        const db = px[2] - centroids[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      sums[bestIdx][0] += px[0];
      sums[bestIdx][1] += px[1];
      sums[bestIdx][2] += px[2];
      sums[bestIdx][3] += 1;
    }

    for (let c = 0; c < centroids.length; c++) {
      if (sums[c][3] > 0) {
        centroids[c] = [
          Math.round(sums[c][0] / sums[c][3]),
          Math.round(sums[c][1] / sums[c][3]),
          Math.round(sums[c][2] / sums[c][3])
        ];
      }
    }
  }

  // Deduplicate very close centroids
  const unique = [];
  for (const rgb of centroids) {
    const tooClose = unique.some((u) => {
      const dr = u[0] - rgb[0];
      const dg = u[1] - rgb[1];
      const db = u[2] - rgb[2];
      return Math.sqrt(dr * dr + dg * dg + db * db) < 22;
    });
    if (!tooClose) unique.push(rgb);
  }
  return unique.map((rgb) => ({ rgb, hex: rgbToHex(rgb) }));
}

export async function extractColorsFromImageFile(file, k = 4) {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (PNG, JPG, WebP, or GIF).");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Image exceeds the 12 MB limit.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });

    const maxDim = 84;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    return extractDominantColorsFromPixels(data, k);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
