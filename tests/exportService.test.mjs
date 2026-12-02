import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildCatalog } from "../public/src/domain/catalogIndex.mjs";
import {
  exportAdobeAseBytes,
  exportCssVariables,
  exportPrintAndInteriorSpec,
  exportScssTokens,
  exportSvgPaletteCard,
  exportTailwindV4,
  exportW3CDesignTokensJson
} from "../public/src/services/exportService.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rawColors = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../data/wada-sanzo-colors.json"), "utf8")
);
const catalog = buildCatalog(rawColors);
const combo = catalog.comboById.get(242);

test("Code & design token exporters produce valid CSS, Tailwind v4, SCSS, JSON, Print & SVG", () => {
  assert.ok(exportCssVariables(combo).includes("--ws-surface:"));
  assert.ok(exportTailwindV4(combo).includes("@theme {"));
  assert.ok(exportScssTokens(combo).includes("$ws-surface:"));
  assert.ok(exportPrintAndInteriorSpec(combo).includes("60% Primary Field"));

  const parsedJson = JSON.parse(exportW3CDesignTokensJson(combo));
  assert.equal(parsedJson.wadaSanzo.combinationId, combo.id);

  const svg = exportSvgPaletteCard(combo);
  assert.ok(svg.startsWith("<?xml") && svg.includes("<svg") && svg.includes("</svg>"));
});

test("exportAdobeAseBytes builds a valid binary Adobe Swatch Exchange (.ase) file", () => {
  const bytes = exportAdobeAseBytes(combo);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Magic header "ASEF"
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  assert.equal(magic, "ASEF");
  // Version 1.0
  assert.equal(dv.getUint16(4, false), 1);
  assert.equal(dv.getUint16(6, false), 0);
  // Blocks = group start + N colors + group end
  assert.equal(dv.getUint32(8, false), combo.colors.length + 2);
  // First block is Group Start (0xc001)
  assert.equal(dv.getUint16(12, false), 0xc001);
});
