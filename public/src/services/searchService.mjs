/**
 * Application Service: Multi-Facet Palette Search & CIEDE2000 Perceptual Matcher.
 */
import { deltaE2000, hexToRgb, rgbToLab } from "../domain/colorMath.mjs";

export function filterCombinations(catalog, criteria = {}) {
  const {
    query = "",
    size = "all",
    swatch = "all",
    temperature = "all",
    mood = "all",
    minContrast = 0,
    colorId = null,
    onlyIds = null,
    sortBy = "id"
  } = criteria;

  let pool;
  if (colorId !== null && colorId !== undefined && catalog.combosByColorId.has(colorId)) {
    pool = catalog.combosByColorId.get(colorId);
  } else if (size !== "all" && catalog.combosBySize.has(Number(size))) {
    pool = catalog.combosBySize.get(Number(size));
  } else {
    pool = catalog.combinations;
  }

  const idAllowSet = Array.isArray(onlyIds) ? new Set(onlyIds) : null;
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = pool.filter((combo) => {
    if (idAllowSet && !idAllowSet.has(combo.id)) return false;
    if (size !== "all" && combo.size !== Number(size)) return false;
    if (swatch !== "all" && !combo.swatches.includes(Number(swatch))) return false;
    if (temperature !== "all" && combo.temperature !== temperature) return false;
    if (mood !== "all" && combo.mood !== mood) return false;
    if (minContrast > 0 && combo.maxContrast < minContrast) return false;
    if (terms.length > 0 && !terms.every((t) => combo.searchableText.includes(t))) return false;
    return true;
  });

  if (sortBy === "contrast-desc") {
    return [...filtered].sort((a, b) => b.maxContrast - a.maxContrast || a.id - b.id);
  }
  if (sortBy === "size-desc") {
    return [...filtered].sort((a, b) => b.size - a.size || a.id - b.id);
  }
  if (sortBy === "id-desc") {
    return [...filtered].sort((a, b) => b.id - a.id);
  }
  return filtered;
}

/**
 * Finds the closest authentic Wada Sanzo colors to any arbitrary HEX or RGB input
 * using CIEDE2000 perceptual color difference.
 */
export function findClosestColors(catalog, hexOrRgb, limit = 6) {
  const rgb = typeof hexOrRgb === "string" ? hexToRgb(hexOrRgb) : hexOrRgb;
  if (!rgb) return [];
  const targetLab = rgbToLab(rgb);

  return catalog.colors
    .map((color) => ({
      color,
      distance: Number(deltaE2000(targetLab, color.lab).toFixed(2))
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}

/**
 * Scores all 348 combinations against one or more target colors (from a picker or photo)
 * and returns the best perceptual palette matches.
 */
export function matchPalettesToColors(catalog, rgbList, limit = 12) {
  if (!Array.isArray(rgbList) || rgbList.length === 0) return [];
  const targetLabs = rgbList.map((rgb) => rgbToLab(rgb));

  return catalog.combinations
    .map((combo) => {
      // Average minimum CIEDE2000 from each target color to its closest pigment in the combo
      let totalDist = 0;
      for (const tLab of targetLabs) {
        let bestForTarget = Infinity;
        for (const c of combo.colors) {
          const d = deltaE2000(tLab, c.lab);
          if (d < bestForTarget) bestForTarget = d;
        }
        totalDist += bestForTarget;
      }
      const avgDistance = totalDist / targetLabs.length;
      const matchPercent = Math.max(0, Math.min(100, Math.round(100 - avgDistance * 2.1)));
      return {
        combo,
        distance: Number(avgDistance.toFixed(2)),
        matchPercent
      };
    })
    .sort((a, b) => a.distance - b.distance || a.combo.id - b.combo.id)
    .slice(0, limit);
}
