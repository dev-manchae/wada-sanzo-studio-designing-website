/**
 * Application Service: Multi-Format Design Token, SVG Spec Card & Binary Adobe .ASE Exporter.
 * Pure ES module (works identically in browser and Node.js unit tests).
 */
import { allocateDesignRoles } from "../domain/catalogIndex.mjs";

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function exportCssVariables(combo, rotation = 0) {
  const roles = allocateDesignRoles(combo.colors, rotation);
  const lines = [
    `/* Wada Sanzo — Combination #${combo.id} (${combo.mood}) */`,
    ":root {",
    `  /* Semantic Design Roles (60-30-10) */`,
    `  --ws-surface: ${roles.surface.hex}; /* ${roles.surface.name} */`,
    `  --ws-secondary: ${roles.secondary.hex}; /* ${roles.secondary.name} */`,
    `  --ws-accent: ${roles.accent.hex}; /* ${roles.accent.name} */`,
    `  --ws-detail: ${roles.detail.hex}; /* ${roles.detail.name} */`,
    `  --ws-ink: ${roles.inkHex};`,
    `  --ws-ink-muted: ${roles.mutedInkHex};`,
    "",
    `  /* Individual Pigments */`
  ];
  combo.colors.forEach((c, idx) => {
    lines.push(`  --ws-${idx + 1}-${slugify(c.name)}: ${c.hex}; /* ${c.oklchCss} */`);
  });
  lines.push("}");
  return lines.join("\n");
}

export function exportTailwindV4(combo, rotation = 0) {
  const roles = allocateDesignRoles(combo.colors, rotation);
  const lines = [
    `/* Tailwind CSS v4 @theme — Wada Sanzo Combination #${combo.id} */`,
    "@theme {",
    `  --color-ws-surface: ${roles.surface.hex};`,
    `  --color-ws-secondary: ${roles.secondary.hex};`,
    `  --color-ws-accent: ${roles.accent.hex};`,
    `  --color-ws-detail: ${roles.detail.hex};`,
    `  --color-ws-ink: ${roles.inkHex};`
  ];
  combo.colors.forEach((c) => {
    lines.push(`  --color-${slugify(c.name)}: ${c.hex};`);
  });
  lines.push("}");
  return lines.join("\n");
}

export function exportScssTokens(combo, rotation = 0) {
  const roles = allocateDesignRoles(combo.colors, rotation);
  const lines = [
    `// Wada Sanzo — Combination #${combo.id} (${combo.mood})`,
    `$ws-surface: ${roles.surface.hex};`,
    `$ws-secondary: ${roles.secondary.hex};`,
    `$ws-accent: ${roles.accent.hex};`,
    `$ws-detail: ${roles.detail.hex};`,
    `$ws-ink: ${roles.inkHex};`,
    ""
  ];
  combo.colors.forEach((c) => {
    lines.push(`$${slugify(c.name)}: ${c.hex}; // CMYK(${c.cmyk.join(", ")})`);
  });
  return lines.join("\n");
}

export function exportW3CDesignTokensJson(combo, rotation = 0) {
  const roles = allocateDesignRoles(combo.colors, rotation);
  const tokens = {
    $description: `Sanzo Wada — A Dictionary of Color Combinations #${combo.id} (${combo.mood})`,
    wadaSanzo: {
      combinationId: combo.id,
      roles: {
        surface: { $type: "color", $value: roles.surface.hex, $description: roles.surface.name },
        secondary: { $type: "color", $value: roles.secondary.hex, $description: roles.secondary.name },
        accent: { $type: "color", $value: roles.accent.hex, $description: roles.accent.name },
        detail: { $type: "color", $value: roles.detail.hex, $description: roles.detail.name },
        ink: { $type: "color", $value: roles.inkHex }
      },
      pigments: Object.fromEntries(
        combo.colors.map((c) => [
          slugify(c.name),
          {
            $type: "color",
            $value: c.hex,
            $extensions: {
              name: c.name,
              cmyk: c.cmyk,
              rgb: c.rgb,
              oklch: c.oklchCss
            }
          }
        ])
      )
    }
  };
  return JSON.stringify(tokens, null, 2);
}

export function exportPrintAndInteriorSpec(combo, rotation = 0) {
  const roles = allocateDesignRoles(combo.colors, rotation);
  const lines = [
    `WADA SANZO STUDIO — DESIGN & PRINT SPECIFICATION`,
    `Combination #${combo.id} | ${combo.size} Colors | Mood: ${combo.mood} | Max Contrast: ${combo.maxContrast}:1`,
    `====================================================================`,
    "",
    `SUGGESTED 60-30-10 PROPORTION GUIDE (Interior / Packaging / Fashion):`,
    `  60% Primary Field   : ${roles.surface.name} (${roles.surface.hex}) — CMYK ${roles.surface.cmyk.join("/")}`,
    `  30% Supporting Mass : ${roles.secondary.name} (${roles.secondary.hex}) — CMYK ${roles.secondary.cmyk.join("/")}`,
    `  10% Focal Accent    : ${roles.accent.name} (${roles.accent.hex}) — CMYK ${roles.accent.cmyk.join("/")}`,
    `  Trim / Detail       : ${roles.detail.name} (${roles.detail.hex}) — CMYK ${roles.detail.cmyk.join("/")}`,
    "",
    `FULL PIGMENT FORMULAS:`
  ];
  combo.colors.forEach((c, idx) => {
    lines.push(
      `  ${idx + 1}. ${c.name.padEnd(28)} HEX ${c.hex} | RGB(${c.rgb.join(", ")}) | CMYK(${c.cmyk.join("%, ")}%) | ${c.oklchCss}`
    );
  });
  return lines.join("\n");
}

/**
 * Generates a print-ready, vector SVG palette card suitable for Figma, Illustrator, or decks.
 */
export function exportSvgPaletteCard(combo) {
  const width = 960;
  const height = 540;
  const pad = 48;
  const innerW = width - pad * 2;
  const colW = innerW / combo.colors.length;
  const swatchH = 320;

  const swatchesSvg = combo.colors
    .map((c, idx) => {
      const x = pad + idx * colW;
      const cx = x + 16;
      return `
    <g>
      <rect x="${x.toFixed(1)}" y="116" width="${(colW - 10).toFixed(1)}" height="${swatchH}" rx="12" fill="${escapeXml(c.hex)}" />
      <text x="${cx.toFixed(1)}" y="464" font-family="Georgia, serif" font-size="16" font-weight="600" fill="#1b1917">${escapeXml(c.name)}</text>
      <text x="${cx.toFixed(1)}" y="486" font-family="Consolas, monospace" font-size="12" fill="#57534e">${escapeXml(c.hex.toUpperCase())}  ·  CMYK ${escapeXml(c.cmyk.join("/"))}</text>
      <text x="${cx.toFixed(1)}" y="504" font-family="Consolas, monospace" font-size="11" fill="#78716c">${escapeXml(c.oklchCss)}</text>
    </g>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#f7f4ee" />
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="18" fill="none" stroke="#d6d0c4" stroke-width="1.5" />
  <text x="${pad}" y="66" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#1b1917">Wada Sanzo · Combination #${combo.id}</text>
  <text x="${pad}" y="92" font-family="system-ui, sans-serif" font-size="13" letter-spacing="1.4" fill="#57534e">HAISHOKU SŌKAN (1933)  ·  ${escapeXml(combo.mood.toUpperCase())}  ·  MAX CONTRAST ${combo.maxContrast}:1</text>
  ${swatchesSvg}
</svg>`;
}

/**
 * Generates a spec-compliant binary Adobe Swatch Exchange (.ase) Uint8Array
 * importable directly into Adobe Photoshop, Illustrator, and InDesign.
 */
export function exportAdobeAseBytes(combo) {
  const chunks = [];

  function writeUtf16BEWithNull(str) {
    const len = str.length + 1;
    const buf = new Uint8Array(2 + len * 2);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, len, false);
    for (let i = 0; i < str.length; i++) {
      dv.setUint16(2 + i * 2, str.charCodeAt(i), false);
    }
    dv.setUint16(2 + str.length * 2, 0, false);
    return buf;
  }

  function makeBlock(blockType, bodyBytes) {
    const block = new Uint8Array(6 + bodyBytes.length);
    const dv = new DataView(block.buffer);
    dv.setUint16(0, blockType, false);
    dv.setUint32(2, bodyBytes.length, false);
    block.set(bodyBytes, 6);
    return block;
  }

  // Group Start (0xc001)
  chunks.push(makeBlock(0xc001, writeUtf16BEWithNull(`Wada Sanzo #${combo.id}`)));

  // Color Entries (0x0001) in RGB float32
  for (const c of combo.colors) {
    const nameBytes = writeUtf16BEWithNull(c.name);
    const body = new Uint8Array(nameBytes.length + 4 + 12 + 2);
    body.set(nameBytes, 0);
    const dv = new DataView(body.buffer);
    let offset = nameBytes.length;
    // "RGB " ASCII model tag
    body[offset++] = 0x52;
    body[offset++] = 0x47;
    body[offset++] = 0x42;
    body[offset++] = 0x20;
    dv.setFloat32(offset, c.rgb[0] / 255, false);
    offset += 4;
    dv.setFloat32(offset, c.rgb[1] / 255, false);
    offset += 4;
    dv.setFloat32(offset, c.rgb[2] / 255, false);
    offset += 4;
    dv.setUint16(offset, 0, false); // Global color type
    chunks.push(makeBlock(0x0001, body));
  }

  // Group End (0xc002)
  chunks.push(makeBlock(0xc002, new Uint8Array(0)));

  const totalBody = chunks.reduce((sum, b) => sum + b.length, 0);
  const out = new Uint8Array(12 + totalBody);
  const header = new DataView(out.buffer);
  // Signature "ASEF"
  out[0] = 0x41;
  out[1] = 0x53;
  out[2] = 0x45;
  out[3] = 0x46;
  header.setUint16(4, 1, false); // major v1
  header.setUint16(6, 0, false); // minor v0
  header.setUint32(8, chunks.length, false);

  let cursor = 12;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}
