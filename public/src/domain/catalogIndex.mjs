/**
 * Pure Domain Layer: Wada Sanzo Catalog & O(1) Lookup Indices.
 * Transforms the raw 159-color dataset into indexed Colors and 348 Combinations
 * with swatch taxonomy, temperature classification, contrast scores, and 60-30-10 roles.
 */
import {
  bestTextInk,
  contrastRatio,
  formatOklch,
  mixRgb,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  rgbToLab,
  rgbToOklch
} from "./colorMath.mjs";

export const SWATCH_FAMILIES = Object.freeze([
  { id: 0, label: "Reds, Pinks & Earths", short: "Reds & Earths", accent: "#c94a3d" },
  { id: 1, label: "Yellows, Ochres & Olives", short: "Yellows & Ochres", accent: "#d49b2a" },
  { id: 2, label: "Greens & Teals", short: "Greens & Teals", accent: "#2d8a6e" },
  { id: 3, label: "Blues & Indigos", short: "Blues & Indigos", accent: "#2f6b9a" },
  { id: 4, label: "Violets & Lavenders", short: "Violets", accent: "#7c5c99" },
  { id: 5, label: "Neutrals & Inks", short: "Neutrals", accent: "#6b7280" }
]);

function classifyTemperature([h, s]) {
  if (s < 14) return "neutral";
  if ((h >= 0 && h < 70) || h >= 320) return "warm";
  if (h >= 150 && h < 285) return "cool";
  return "balanced";
}

function derivePaletteMood(colors) {
  const avgLum = colors.reduce((sum, c) => sum + c.luminance, 0) / colors.length;
  const avgSat = colors.reduce((sum, c) => sum + c.hsl[1], 0) / colors.length;
  const maxContrast = computeMaxPairContrast(colors);

  if (avgLum > 0.58 && avgSat < 45) return "Airy Pastel";
  if (avgLum < 0.22) return "Deep Nocturne";
  if (avgSat >= 56 && maxContrast >= 4.5) return "Bold Editorial";
  if (avgSat < 32) return "Wabi-Sabi Earth";
  return "Balanced Classic";
}

export function computeMaxPairContrast(colors) {
  let best = 1;
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const ratio = contrastRatio(colors[i].rgb, colors[j].rgb);
      if (ratio > best) best = ratio;
    }
  }
  return Number(best.toFixed(2));
}

/**
 * Assigns practical 60-30-10 design roles (surface, secondary, accent, detail, ink)
 * from any 2-, 3-, or 4-color Wada Sanzo combination, with optional rotation offset.
 */
export function allocateDesignRoles(colors, rotation = 0) {
  if (!colors || colors.length === 0) return null;
  const n = colors.length;
  const sorted = [...colors].sort((a, b) => b.luminance - a.luminance);
  const shift = ((rotation % n) + n) % n;
  const ordered = sorted.map((_, idx) => sorted[(idx + shift) % n]);

  const surface = ordered[0];
  const secondary = ordered[1 % n];
  const accent = ordered[n >= 3 ? 2 : 1 % n];
  const detail = ordered[n >= 4 ? 3 : n - 1];

  // Ensure readable primary ink against surface: use darkest palette color if AA >= 4.5, else calibrated ink
  const candidates = [...colors].sort(
    (a, b) => contrastRatio(b.rgb, surface.rgb) - contrastRatio(a.rgb, surface.rgb)
  );
  const bestPaletteInk = candidates[0];
  const paletteInkRatio = contrastRatio(bestPaletteInk.rgb, surface.rgb);

  const inkHex = paletteInkRatio >= 4.5 ? bestPaletteInk.hex : bestTextInk(surface.rgb);
  const mutedInkRgb =
    paletteInkRatio >= 4.5
      ? mixRgb(bestPaletteInk.rgb, surface.rgb, 0.34)
      : mixRgb(bestTextInk(surface.rgb) === "#141210" ? [20, 18, 16] : [250, 248, 245], surface.rgb, 0.38);

  return {
    surface,
    secondary,
    accent,
    detail,
    inkHex,
    mutedInkHex: rgbToHex(mutedInkRgb),
    onSecondaryInk: bestTextInk(secondary.rgb),
    onAccentInk: bestTextInk(accent.rgb),
    onDetailInk: bestTextInk(detail.rgb)
  };
}

/**
 * Builds O(1) indexed catalog structure from raw mattdesl colors.json array.
 */
export function buildCatalog(rawColors) {
  if (!Array.isArray(rawColors) || rawColors.length === 0) {
    throw new Error("Invalid Wada Sanzo color dataset: expected non-empty array.");
  }

  const colors = [];
  const colorById = new Map();
  const colorsBySwatch = new Map(SWATCH_FAMILIES.map((f) => [f.id, []]));
  const comboMembers = new Map();

  rawColors.forEach((entry, index) => {
    const rgb = entry.rgb;
    const hsl = rgbToHsl(rgb);
    // Compute consistent D65 sRGB Lab so user HEX & photo RGB inputs match identical pigments at exact 0.00 Delta-E
    const lab = rgbToLab(rgb);
    const oklch = rgbToOklch(rgb);
    const luminance = relativeLuminance(rgb);

    const color = Object.freeze({
      id: index,
      name: entry.name,
      hex: entry.hex.toLowerCase(),
      rgb: Object.freeze([...rgb]),
      cmyk: Object.freeze([...entry.cmyk]),
      hsl: Object.freeze(hsl),
      lab: Object.freeze([...lab]),
      oklch: Object.freeze(oklch),
      oklchCss: formatOklch(rgb),
      luminance,
      textInk: bestTextInk(rgb),
      swatch: entry.swatch,
      swatchLabel: SWATCH_FAMILIES[entry.swatch]?.short || "Classic",
      temperature: classifyTemperature(hsl),
      combinations: Object.freeze([...entry.combinations])
    });

    colors.push(color);
    colorById.set(index, color);
    if (colorsBySwatch.has(color.swatch)) {
      colorsBySwatch.get(color.swatch).push(color);
    }

    for (const comboId of entry.combinations) {
      if (!comboMembers.has(comboId)) comboMembers.set(comboId, []);
      comboMembers.get(comboId).push(color);
    }
  });

  const combinations = [];
  const comboById = new Map();
  const combosBySize = new Map([
    [2, []],
    [3, []],
    [4, []]
  ]);
  const combosByColorId = new Map();

  const sortedIds = [...comboMembers.keys()].sort((a, b) => a - b);

  for (const id of sortedIds) {
    const memberColors = comboMembers.get(id);
    const maxContrast = computeMaxPairContrast(memberColors);
    const swatchSet = new Set(memberColors.map((c) => c.swatch));
    const temps = new Set(memberColors.map((c) => c.temperature));
    let temperature = "balanced";
    if (temps.has("warm") && !temps.has("cool")) temperature = "warm";
    else if (temps.has("cool") && !temps.has("warm")) temperature = "cool";
    else if (temps.size === 1 && temps.has("neutral")) temperature = "neutral";

    const searchableText = [
      `#${id}`,
      `combo ${id}`,
      `combination ${id}`,
      ...memberColors.map((c) => c.name),
      ...memberColors.map((c) => c.hex),
      ...memberColors.map((c) => c.swatchLabel)
    ]
      .join(" ")
      .toLowerCase();

    const combo = Object.freeze({
      id,
      size: memberColors.length,
      colors: Object.freeze(memberColors),
      colorIds: Object.freeze(memberColors.map((c) => c.id)),
      swatches: Object.freeze([...swatchSet]),
      temperature,
      mood: derivePaletteMood(memberColors),
      maxContrast,
      hasAA: maxContrast >= 4.5,
      hasAAA: maxContrast >= 7.0,
      searchableText
    });

    combinations.push(combo);
    comboById.set(id, combo);
    if (combosBySize.has(combo.size)) {
      combosBySize.get(combo.size).push(combo);
    }
    for (const c of memberColors) {
      if (!combosByColorId.has(c.id)) combosByColorId.set(c.id, []);
      combosByColorId.get(c.id).push(combo);
    }
  }

  return Object.freeze({
    colors: Object.freeze(colors),
    combinations: Object.freeze(combinations),
    colorById,
    comboById,
    colorsBySwatch,
    combosBySize,
    combosByColorId
  });
}
