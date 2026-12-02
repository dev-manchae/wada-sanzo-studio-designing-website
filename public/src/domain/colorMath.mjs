/**
 * Pure Domain Layer: Perceptual Color Math, WCAG 2.1 Contrast, OKLCH & CIEDE2000.
 * Zero browser or framework dependencies.
 */

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHex(input) {
  if (typeof input !== "string") return null;
  const cleaned = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return (
      "#" +
      cleaned
        .split("")
        .map((c) => c + c)
        .join("")
        .toLowerCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return "#" + cleaned.toLowerCase();
  }
  return null;
}

export function hexToRgb(hex) {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16)
  ];
}

export function rgbToHex([r, g, b]) {
  return (
    "#" +
    [r, g, b]
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function rgbToHsl([r, g, b]) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6;
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

function srgbChannelToLinear(c255) {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgbChannel(lin) {
  const c = clamp(lin, 0, 1);
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(clamp(s, 0, 1) * 255);
}

/**
 * Exact sRGB -> CIE D65 Lab conversion for perceptual matching.
 */
export function rgbToLab([r, g, b]) {
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Modern CSS OKLCH conversion (Björn Ottosson's OKLab matrix).
 */
export function rgbToOklch([r, g, b]) {
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);

  const l = Math.cbrt(0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl);
  const m = Math.cbrt(0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl);
  const s = Math.cbrt(0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bVal = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const C = Math.sqrt(a * a + bVal * bVal);
  let H = Math.atan2(bVal, a) * RAD;
  if (H < 0) H += 360;

  return {
    l: Number((L * 100).toFixed(1)),
    c: Number(C.toFixed(3)),
    h: C < 0.0005 ? 0 : Number(H.toFixed(1))
  };
}

export function formatOklch(rgb) {
  const { l, c, h } = rgbToOklch(rgb);
  return `oklch(${l}% ${c} ${h})`;
}

/**
 * CIEDE2000 perceptual color difference (Delta E 2000).
 * Industry-standard perceptual distance in CIELAB space.
 */
export function deltaE2000(lab1, lab2) {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const avgC = (C1 + C2) / 2;
  const avgC7 = Math.pow(avgC, 7);
  const G = 0.5 * (1 - Math.sqrt(avgC7 / (avgC7 + Math.pow(25, 7))));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  const hp = (b, ap) => {
    if (b === 0 && ap === 0) return 0;
    const angle = Math.atan2(b, ap) * RAD;
    return angle >= 0 ? angle : angle + 360;
  };
  const h1p = hp(b1, a1p);
  const h2p = hp(b2, a2p);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * DEG);

  const avgLp = (L1 + L2) / 2;
  const avgCp = (C1p + C2p) / 2;

  let avgHp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) avgHp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) avgHp = (h1p + h2p + 360) / 2;
    else avgHp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((avgHp - 30) * DEG) +
    0.24 * Math.cos(2 * avgHp * DEG) +
    0.32 * Math.cos((3 * avgHp + 6) * DEG) -
    0.2 * Math.cos((4 * avgHp - 63) * DEG);

  const dTheta = 30 * Math.exp(-Math.pow((avgHp - 275) / 25, 2));
  const avgCp7 = Math.pow(avgCp, 7);
  const RC = 2 * Math.sqrt(avgCp7 / (avgCp7 + Math.pow(25, 7)));
  const avgLp50 = Math.pow(avgLp - 50, 2);
  const SL = 1 + (0.015 * avgLp50) / Math.sqrt(20 + avgLp50);
  const SC = 1 + 0.045 * avgCp;
  const SH = 1 + 0.015 * avgCp * T;
  const RT = -Math.sin(2 * dTheta * DEG) * RC;

  const termL = dLp / SL;
  const termC = dCp / SC;
  const termH = dHp / SH;

  return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
}

/**
 * WCAG 2.1 Relative Luminance & Contrast Ratio.
 */
export function relativeLuminance([r, g, b]) {
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

export function contrastRatio(rgbA, rgbB) {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function wcagGrade(ratio) {
  if (ratio >= 7.0) return { level: "AAA", passAA: true, passAALarge: true, passAAA: true };
  if (ratio >= 4.5) return { level: "AA", passAA: true, passAALarge: true, passAAA: false };
  if (ratio >= 3.0) return { level: "AA Large", passAA: false, passAALarge: true, passAAA: false };
  return { level: "Fail", passAA: false, passAALarge: false, passAAA: false };
}

/**
 * Picks the highest-contrast ink color (#141210 or #faf8f5) for legible text on any swatch.
 */
export function bestTextInk(bgRgb) {
  const darkInk = [20, 18, 16];
  const lightInk = [250, 248, 245];
  return contrastRatio(bgRgb, darkInk) >= contrastRatio(bgRgb, lightInk)
    ? "#141210"
    : "#faf8f5";
}

/**
 * Color Vision Deficiency simulation matrices (Viénot / Brettel approximation in linear RGB).
 */
const CVD_MATRICES = {
  normal: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998]
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881]
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039]
  ]
};

export function simulateColorBlindness(rgb, mode = "normal") {
  const m = CVD_MATRICES[mode] || CVD_MATRICES.normal;
  if (mode === "normal") return [...rgb];
  const rl = srgbChannelToLinear(rgb[0]);
  const gl = srgbChannelToLinear(rgb[1]);
  const bl = srgbChannelToLinear(rgb[2]);

  return [
    linearToSrgbChannel(m[0][0] * rl + m[0][1] * gl + m[0][2] * bl),
    linearToSrgbChannel(m[1][0] * rl + m[1][1] * gl + m[1][2] * bl),
    linearToSrgbChannel(m[2][0] * rl + m[2][1] * gl + m[2][2] * bl)
  ];
}

export function mixRgb(rgbA, rgbB, weightB = 0.5) {
  const wA = 1 - weightB;
  return [
    Math.round(rgbA[0] * wA + rgbB[0] * weightB),
    Math.round(rgbA[1] * wA + rgbB[1] * weightB),
    Math.round(rgbA[2] * wA + rgbB[2] * weightB)
  ];
}
