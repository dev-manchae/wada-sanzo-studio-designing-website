import assert from "node:assert/strict";
import test from "node:test";
import {
  bestTextInk,
  contrastRatio,
  deltaE2000,
  hexToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
  rgbToLab,
  rgbToOklch,
  simulateColorBlindness,
  wcagGrade
} from "../public/src/domain/colorMath.mjs";

test("normalizeHex & hexToRgb handle 3-digit, 6-digit, and invalid inputs", () => {
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(normalizeHex(" c94a3d "), "#c94a3d");
  assert.equal(normalizeHex("not-a-hex"), null);
  assert.deepEqual(hexToRgb("#c94a3d"), [201, 74, 61]);
  assert.equal(rgbToHex([201, 74, 61]), "#c94a3d");
});

test("WCAG 2.1 contrast ratio and grading are mathematically accurate", () => {
  assert.equal(Number(contrastRatio([0, 0, 0], [255, 255, 255]).toFixed(2)), 21.0);
  assert.equal(Number(contrastRatio([120, 80, 60], [120, 80, 60]).toFixed(2)), 1.0);
  assert.equal(wcagGrade(7.5).level, "AAA");
  assert.equal(wcagGrade(5.0).level, "AA");
  assert.equal(wcagGrade(3.4).level, "AA Large");
  assert.equal(wcagGrade(2.1).level, "Fail");
  assert.equal(bestTextInk([250, 248, 240]), "#141210");
  assert.equal(bestTextInk([18, 22, 30]), "#faf8f5");
});

test("CIEDE2000 perceptual distance orders near colors closer than distant colors", () => {
  const red = rgbToLab([200, 50, 45]);
  const nearRed = rgbToLab([194, 58, 50]);
  const teal = rgbToLab([30, 140, 130]);

  assert.equal(deltaE2000(red, red), 0);
  const dNear = deltaE2000(red, nearRed);
  const dFar = deltaE2000(red, teal);
  assert.ok(dNear > 0 && dNear < 6, `Expected near Delta-E < 6, got ${dNear}`);
  assert.ok(dFar > 40, `Expected distant Delta-E > 40, got ${dFar}`);
});

test("HSL, OKLCH, and color-blindness simulation produce valid bounded ranges", () => {
  const hsl = rgbToHsl([201, 74, 61]);
  assert.ok(hsl[0] >= 0 && hsl[0] <= 360);
  const oklch = rgbToOklch([201, 74, 61]);
  assert.ok(oklch.l > 40 && oklch.l < 70);
  assert.ok(oklch.c > 0.1);

  const sim = simulateColorBlindness([201, 74, 61], "deuteranopia");
  assert.equal(sim.length, 3);
  assert.ok(sim.every((ch) => ch >= 0 && ch <= 255));
});
