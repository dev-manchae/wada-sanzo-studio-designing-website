import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { allocateDesignRoles, buildCatalog } from "../public/src/domain/catalogIndex.mjs";
import {
  filterCombinations,
  findClosestColors,
  matchPalettesToColors
} from "../public/src/services/searchService.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rawColors = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../data/wada-sanzo-colors.json"), "utf8")
);
const catalog = buildCatalog(rawColors);

test("Catalog indexes all 159 Wada Sanzo colors and 348 combinations accurately", () => {
  assert.equal(catalog.colors.length, 159);
  assert.equal(catalog.combinations.length, 348);
  assert.equal(catalog.combosBySize.get(2).length, 120);
  assert.equal(catalog.combosBySize.get(3).length, 120);
  assert.equal(catalog.combosBySize.get(4).length, 108);
  assert.ok(catalog.comboById.has(1));
  assert.ok(catalog.comboById.has(348));
});

test("allocateDesignRoles rotates surface/secondary/accent deterministically", () => {
  const combo = catalog.comboById.get(242);
  const r0 = allocateDesignRoles(combo.colors, 0);
  const r1 = allocateDesignRoles(combo.colors, 1);
  assert.notEqual(r0.surface.id, r1.surface.id);
  assert.ok(r0.inkHex.startsWith("#"));
});

test("filterCombinations supports size, contrast, pigment, and text query", () => {
  const fourColorAA = filterCombinations(catalog, { size: 4, minContrast: 4.5 });
  assert.ok(fourColorAA.length > 0);
  assert.ok(fourColorAA.every((c) => c.size === 4 && c.maxContrast >= 4.5));

  const byNum = filterCombinations(catalog, { query: "#142" });
  assert.equal(byNum.length, 1);
  assert.equal(byNum[0].id, 142);
});

test("Perceptual matcher returns exact 0 Delta-E for known pigment and ranked palettes", () => {
  const sample = catalog.colors[10];
  const closest = findClosestColors(catalog, sample.hex, 3);
  assert.equal(closest[0].color.id, sample.id);
  assert.ok(closest[0].distance < 0.5);

  const palettes = matchPalettesToColors(catalog, [sample.rgb], 5);
  assert.equal(palettes.length, 5);
  assert.ok(palettes[0].matchPercent >= 90);
});
