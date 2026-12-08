/**
 * Presentation Layer: 5-Discipline Interactive Live Design Studio.
 * Renders Web UI, Branding & Packaging, Fashion & Textile, Interior & Architecture,
 * and Editorial Graphic Poster using the active Wada Sanzo combination & 60-30-10 roles.
 */
import { allocateDesignRoles } from "../domain/catalogIndex.mjs";
import { bestTextInk, rgbToHex, simulateColorBlindness } from "../domain/colorMath.mjs";

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mapColorsForCvd(colors, cvdMode) {
  if (!cvdMode || cvdMode === "normal") return colors;
  return colors.map((c) => {
    const simRgb = simulateColorBlindness(c.rgb, cvdMode);
    return {
      ...c,
      rgb: simRgb,
      hex: rgbToHex(simRgb),
      textInk: bestTextInk(simRgb)
    };
  });
}

function renderWebMockup(combo, roles, roleRotation = 0) {
  // For bold 2-color or saturated/mid-tone surfaces at rotation 0, ground on neutral archival paper
  // so pigments shine like a real editorial website; clicking "Swap Roles" tests full-bleed pigment grounds!
  const useNeutralGround =
    roleRotation === 0 &&
    ((combo.size === 2 && combo.maxContrast < 4.5) ||
      (roles.surface.luminance < 0.72 && roles.surface.hsl[1] > 24));

  const pageBg = useNeutralGround ? "#faf8f4" : roles.surface.hex;
  const ink = useNeutralGround ? "#171614" : roles.inkHex;
  const muted = useNeutralGround ? "#5c574f" : roles.mutedInkHex;
  const primaryPigment = useNeutralGround ? roles.surface : roles.accent;
  const primaryFill = primaryPigment.hex;
  const primaryInk = bestTextInk(primaryPigment.rgb);
  const secondaryFill = roles.secondary.hex;
  const secondaryInk = roles.onSecondaryInk;
  const det = roles.detail.hex;

  return `
    <div class="mockup-web reveal-in" style="background:${pageBg}; color:${ink};">
      <div class="mweb-nav">
        <strong style="font-family:var(--font-serif); font-size:1.1rem; font-weight:400; letter-spacing:0.01em;">Atelier Sōkan</strong>
        <div style="display:flex; align-items:center; gap:14px; color:${muted}; font-size:0.72rem;">
          <span>Archive</span>
          <span>Objects</span>
          <span style="padding:2px 8px; border-radius:2px; background:${primaryFill}; color:${primaryInk}; font-family:var(--font-mono); font-size:0.65rem;">NO.${String(combo.id).padStart(3, "0")}</span>
        </div>
      </div>

      <div class="mweb-hero">
        <div>
          <span style="font-family:var(--font-mono); font-size:0.64rem; letter-spacing:0.1em; text-transform:uppercase; color:${muted};">${esc(combo.mood)} · ${combo.size} Pigments</span>
          <h4>Timeless Japanese color balance for modern interfaces.</h4>
          <p style="color:${muted};">Featuring ${esc(roles.surface.name)} and ${esc(roles.secondary.name)} composed with disciplined editorial contrast.</p>
          <div class="mweb-btns">
            <span class="mweb-btn" style="background:${primaryFill}; color:${primaryInk};">Explore Collection</span>
            <span class="mweb-btn" style="background:${secondaryFill}; color:${secondaryInk};">View Pigments</span>
          </div>
        </div>
        <div style="border-radius:3px; overflow:hidden; border:1px solid color-mix(in srgb, ${ink} 12%, transparent);">
          <div style="height:86px; background:${primaryFill}; padding:10px; display:flex; align-items:flex-end; color:${primaryInk}; font-family:var(--font-mono); font-size:0.66rem;">
            ${esc(primaryPigment.name)} · ${esc(primaryPigment.hex.toUpperCase())}
          </div>
          <div style="height:54px; display:grid; grid-template-columns:1fr 1fr;">
            <div style="background:${secondaryFill}; padding:7px 9px; color:${secondaryInk}; font-family:var(--font-mono); font-size:0.62rem; display:flex; align-items:flex-end;">${esc(roles.secondary.hex.toUpperCase())}</div>
            <div style="background:${det}; padding:7px 9px; color:${roles.onDetailInk}; font-family:var(--font-mono); font-size:0.62rem; display:flex; align-items:flex-end;">${esc(roles.detail.hex.toUpperCase())}</div>
          </div>
        </div>
      </div>

      <div class="mweb-cards">
        <div class="mweb-kpi" style="background:${primaryFill}; color:${primaryInk};">
          <span style="opacity:0.8; font-family:var(--font-mono); font-size:0.62rem;">PRIMARY</span>
          <strong>${esc(primaryPigment.name.split(" ")[0])}</strong>
        </div>
        <div class="mweb-kpi" style="background:${secondaryFill}; color:${secondaryInk};">
          <span style="opacity:0.8; font-family:var(--font-mono); font-size:0.62rem;">SECONDARY</span>
          <strong>${esc(roles.secondary.name.split(" ")[0])}</strong>
        </div>
        <div class="mweb-kpi" style="background:${det}; color:${roles.onDetailInk};">
          <span style="opacity:0.8; font-family:var(--font-mono); font-size:0.62rem;">CONTRAST</span>
          <strong class="mono" style="font-family:var(--font-mono); font-size:0.95rem;">${combo.maxContrast}:1</strong>
        </div>
      </div>
    </div>
  `;
}

function renderBrandingPackagingMockup(combo, roles) {
  const s = roles.surface.hex;
  const sec = roles.secondary.hex;
  const acc = roles.accent.hex;
  const det = roles.detail.hex;
  const ink = roles.inkHex;

  return `
    <div class="mockup-svg-wrap reveal-in">
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Branding and luxury packaging preview for Combination #${combo.id}">
        <rect width="640" height="360" fill="${s}" />
        <!-- Soft studio surface shadow -->
        <ellipse cx="220" cy="316" rx="145" ry="18" fill="${ink}" fill-opacity="0.12" />
        <ellipse cx="472" cy="304" rx="115" ry="14" fill="${ink}" fill-opacity="0.1" />

        <!-- Luxury Rigid Packaging Box (Front + Isometric Side + Lid) -->
        <polygon points="104,76 266,76 266,306 104,306" fill="${sec}" />
        <polygon points="266,76 318,54 318,282 266,306" fill="${det}" />
        <polygon points="104,76 156,54 318,54 266,76" fill="${acc}" />

        <!-- Embossed Belly Band & Seal -->
        <rect x="104" y="136" width="162" height="92" fill="${s}" fill-opacity="0.94" />
        <polygon points="266,136 318,114 318,206 266,228" fill="${s}" fill-opacity="0.72" />
        <circle cx="185" cy="170" r="18" fill="${acc}" />
        <circle cx="185" cy="170" r="9" fill="none" stroke="${roles.onAccentInk}" stroke-width="2" />
        <text x="185" y="206" text-anchor="middle" font-family="Georgia, serif" font-size="13" font-weight="700" letter-spacing="2" fill="${ink}">KYOTO NO.${combo.id}</text>
        <text x="185" y="220" text-anchor="middle" font-family="system-ui, sans-serif" font-size="8.5" letter-spacing="1.6" fill="${ink}" fill-opacity="0.7">BOTANICAL INFUSION</text>

        <!-- Letterpress Business Card -->
        <rect x="366" y="74" width="218" height="126" rx="10" fill="${det}" />
        <rect x="380" y="88" width="190" height="98" rx="6" fill="none" stroke="${roles.onDetailInk}" stroke-opacity="0.32" stroke-width="1" />
        <circle cx="406" cy="116" r="11" fill="${acc}" />
        <rect x="424" y="109" width="22" height="14" rx="3" fill="${sec}" />
        <text x="396" y="150" font-family="Georgia, serif" font-size="15" font-weight="700" fill="${roles.onDetailInk}">Wada Atelier</text>
        <text x="396" y="167" font-family="Consolas, monospace" font-size="9.5" fill="${roles.onDetailInk}" fill-opacity="0.78">${esc(roles.surface.hex)} · ${esc(roles.accent.hex)}</text>

        <!-- Woven Hangtag -->
        <rect x="388" y="224" width="174" height="72" rx="10" fill="${acc}" />
        <circle cx="408" cy="260" r="6" fill="${s}" />
        <text x="426" y="255" font-family="Georgia, serif" font-size="13" font-weight="700" fill="${roles.onAccentInk}">EDITION #${combo.id}</text>
        <text x="426" y="272" font-family="Consolas, monospace" font-size="9" fill="${roles.onAccentInk}" fill-opacity="0.85">CMYK ${esc(roles.accent.cmyk.join("/"))}</text>
      </svg>
    </div>
  `;
}

function renderFashionTextileMockup(combo, roles) {
  const s = roles.surface.hex;
  const sec = roles.secondary.hex;
  const acc = roles.accent.hex;
  const det = roles.detail.hex;
  const ink = roles.inkHex;

  return `
    <div class="mockup-svg-wrap reveal-in">
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fashion silhouette and woven textile preview for Combination #${combo.id}">
        <defs>
          <pattern id="kasuri-weave-${combo.id}" width="36" height="36" patternUnits="userSpaceOnUse">
            <rect width="36" height="36" fill="${sec}" />
            <path d="M0 18 L18 0 L36 18 L18 36 Z" fill="${det}" fill-opacity="0.75" />
            <circle cx="18" cy="18" r="4.5" fill="${acc}" />
            <line x1="0" y1="18" x2="36" y2="18" stroke="${s}" stroke-opacity="0.35" stroke-width="1" />
          </pattern>
        </defs>
        <rect width="640" height="360" fill="${s}" />

        <!-- Editorial Fashion Silhouette (Layered Coat + Knit + Obi Belt + Wide Trousers) -->
        <g transform="translate(88, 22)">
          <!-- Head / Collar minimalist silhouette -->
          <circle cx="120" cy="34" r="18" fill="${ink}" fill-opacity="0.16" />
          <!-- Inner Tunic / Knit -->
          <path d="M88 64 L152 64 L160 176 L80 176 Z" fill="${acc}" />
          <!-- Wide Draped Trousers -->
          <path d="M84 176 L156 176 L168 310 L126 310 L120 218 L114 310 L72 310 Z" fill="${det}" />
          <!-- Layered Kimono Overcoat Left & Right Panels -->
          <path d="M86 64 L44 96 L32 204 L62 208 L76 130 L84 252 L114 252 L112 64 Z" fill="${sec}" />
          <path d="M154 64 L196 96 L208 204 L178 208 L164 130 L156 252 L126 252 L128 64 Z" fill="${sec}" />
          <!-- Contrast Collar Lapels -->
          <path d="M98 64 L118 140 L108 144 L86 72 Z" fill="${det}" />
          <path d="M142 64 L122 140 L132 144 L154 72 Z" fill="${det}" />
          <!-- Accent Obi Belt & Sash -->
          <rect x="82" y="156" width="76" height="18" rx="4" fill="${acc}" />
          <path d="M134 172 L152 224 L138 228 L124 174 Z" fill="${acc}" />
        </g>

        <!-- Woven Textile & Swatch Specification Column -->
        <rect x="356" y="34" width="244" height="162" rx="14" fill="url(#kasuri-weave-${combo.id})" stroke="${ink}" stroke-opacity="0.14" />
        <text x="356" y="224" font-family="Georgia, serif" font-size="18" font-weight="700" fill="${ink}">Lookbook &amp; Textile</text>
        <text x="356" y="244" font-family="system-ui, sans-serif" font-size="11" fill="${ink}" fill-opacity="0.72">Outerwear: ${esc(roles.secondary.name)}</text>
        <text x="356" y="262" font-family="system-ui, sans-serif" font-size="11" fill="${ink}" fill-opacity="0.72">Base / Belt Accent: ${esc(roles.accent.name)}</text>
        <text x="356" y="280" font-family="system-ui, sans-serif" font-size="11" fill="${ink}" fill-opacity="0.72">Trousers &amp; Trim: ${esc(roles.detail.name)}</text>

        <!-- Fabric Thread Chips -->
        <g transform="translate(356, 298)">
          <rect x="0" y="0" width="54" height="28" rx="7" fill="${s}" stroke="${ink}" stroke-opacity="0.22" />
          <rect x="62" y="0" width="54" height="28" rx="7" fill="${sec}" />
          <rect x="124" y="0" width="54" height="28" rx="7" fill="${acc}" />
          <rect x="186" y="0" width="54" height="28" rx="7" fill="${det}" />
        </g>
      </svg>
    </div>
  `;
}

function renderInteriorMockup(combo, roles) {
  const s = roles.surface.hex;
  const sec = roles.secondary.hex;
  const acc = roles.accent.hex;
  const det = roles.detail.hex;
  const ink = roles.inkHex;

  return `
    <div class="mockup-svg-wrap reveal-in">
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interior color planning elevation for Combination #${combo.id}">
        <!-- 60% Primary Wall -->
        <rect x="0" y="0" width="640" height="266" fill="${s}" />
        <!-- Architectural Wainscoting / Floor Plane -->
        <rect x="0" y="266" width="640" height="94" fill="${det}" fill-opacity="0.24" />
        <rect x="0" y="260" width="640" height="8" fill="${ink}" fill-opacity="0.14" />

        <!-- Subtle Shoji Window Niche -->
        <rect x="34" y="34" width="118" height="176" rx="4" fill="#ffffff" fill-opacity="0.45" stroke="${ink}" stroke-opacity="0.22" stroke-width="2" />
        <line x1="93" y1="34" x2="93" y2="210" stroke="${ink}" stroke-opacity="0.18" stroke-width="1.5" />
        <line x1="34" y1="92" x2="152" y2="92" stroke="${ink}" stroke-opacity="0.18" stroke-width="1.5" />
        <line x1="34" y1="150" x2="152" y2="150" stroke="${ink}" stroke-opacity="0.18" stroke-width="1.5" />

        <!-- Framed Woodblock Artwork on Wall -->
        <rect x="242" y="38" width="156" height="106" rx="4" fill="${det}" />
        <rect x="252" y="48" width="136" height="86" fill="${s}" />
        <circle cx="308" cy="91" r="24" fill="${acc}" />
        <rect x="318" y="72" width="46" height="44" rx="4" fill="${sec}" fill-opacity="0.9" />

        <!-- Standing Floor Lamp -->
        <line x1="538" y1="96" x2="538" y2="278" stroke="${ink}" stroke-opacity="0.55" stroke-width="3" />
        <ellipse cx="538" cy="278" rx="22" ry="6" fill="${det}" />
        <path d="M510 96 L566 96 L556 58 L520 58 Z" fill="${acc}" />

        <!-- Woven Area Rug -->
        <ellipse cx="320" cy="316" rx="210" ry="26" fill="${det}" fill-opacity="0.88" />
        <ellipse cx="320" cy="316" rx="184" ry="18" fill="none" stroke="${s}" stroke-opacity="0.35" stroke-width="1.5" />

        <!-- 30% Primary Sofa Mass -->
        <rect x="174" y="190" width="292" height="72" rx="18" fill="${sec}" />
        <rect x="164" y="218" width="312" height="58" rx="14" fill="${sec}" stroke="${ink}" stroke-opacity="0.14" />
        <!-- Sofa Legs -->
        <rect x="188" y="274" width="10" height="18" rx="3" fill="${det}" />
        <rect x="442" y="274" width="10" height="18" rx="3" fill="${det}" />
        <!-- 10% Accent Cushions -->
        <rect x="200" y="206" width="44" height="38" rx="10" fill="${acc}" transform="rotate(-6 222 225)" />
        <rect x="396" y="206" width="44" height="38" rx="10" fill="${det}" transform="rotate(5 418 225)" />

        <!-- 60-30-10 Proportion Legend Bar -->
        <rect x="34" y="330" width="340" height="14" rx="7" fill="${s}" stroke="${ink}" stroke-opacity="0.2" />
        <rect x="380" y="330" width="150" height="14" rx="7" fill="${sec}" />
        <rect x="536" y="330" width="70" height="14" rx="7" fill="${acc}" />
      </svg>
    </div>
  `;
}

function renderGraphicPosterMockup(combo, roles) {
  const s = roles.surface.hex;
  const sec = roles.secondary.hex;
  const acc = roles.accent.hex;
  const det = roles.detail.hex;
  const ink = roles.inkHex;

  return `
    <div class="mockup-svg-wrap reveal-in">
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Editorial exhibition poster preview for Combination #${combo.id}">
        <rect width="640" height="360" fill="${s}" />
        <!-- Modernist Geometric Composition -->
        <rect x="32" y="28" width="290" height="304" rx="10" fill="${sec}" />
        <circle cx="177" cy="148" r="88" fill="${acc}" />
        <path d="M32 230 Q177 170 322 230 L322 332 L32 332 Z" fill="${det}" />
        <circle cx="242" cy="102" r="24" fill="${s}" />

        <!-- Swiss/Japanese Exhibition Typography -->
        <text x="358" y="62" font-family="JetBrains Mono, Consolas, monospace" font-size="11" letter-spacing="1.8" fill="${ink}" fill-opacity="0.7">TOKYO · 1933 — EDITION #${combo.id}</text>
        <text x="358" y="116" font-family="Instrument Serif, Georgia, serif" font-size="44" font-weight="400" fill="${ink}">Haishoku</text>
        <text x="358" y="156" font-family="Instrument Serif, Georgia, serif" font-size="44" font-weight="400" fill="${acc}">Sōkan</text>
        <line x1="358" y1="174" x2="604" y2="174" stroke="${ink}" stroke-opacity="0.22" stroke-width="1.5" />
        ${combo.colors
          .map(
            (c, idx) =>
              `<text x="358" y="${196 + idx * 17}" font-family="Inter, system-ui, sans-serif" font-size="11.5" fill="${ink}" fill-opacity="0.84">${esc(c.name)}</text>`
          )
          .join("")}

        <!-- Vertical Hanko Stamp Seal -->
        <rect x="556" y="246" width="44" height="84" rx="6" fill="none" stroke="${acc}" stroke-width="2.5" />
        <text x="578" y="276" text-anchor="middle" font-family="Georgia, serif" font-size="14" font-weight="700" fill="${acc}">配</text>
        <text x="578" y="297" text-anchor="middle" font-family="Georgia, serif" font-size="14" font-weight="700" fill="${acc}">色</text>
        <text x="578" y="318" text-anchor="middle" font-family="Consolas, monospace" font-size="10" font-weight="700" fill="${acc}">${combo.id}</text>

        <!-- Palette Color Bar Footer -->
        <g transform="translate(358, 286)">
          ${combo.colors
            .map((c, idx) => `<rect x="${idx * 44}" y="0" width="38" height="44" rx="6" fill="${esc(c.hex)}" />`)
            .join("")}
        </g>
      </svg>
    </div>
  `;
}

export function renderDesignMockup(combo, { discipline = "web", roleRotation = 0, cvdMode = "normal" } = {}) {
  const displayColors = mapColorsForCvd(combo.colors, cvdMode);
  const displayCombo = { ...combo, colors: displayColors };
  const roles = allocateDesignRoles(displayColors, roleRotation);

  switch (discipline) {
    case "branding":
      return renderBrandingPackagingMockup(displayCombo, roles);
    case "fashion":
      return renderFashionTextileMockup(displayCombo, roles);
    case "interior":
      return renderInteriorMockup(displayCombo, roles);
    case "poster":
      return renderGraphicPosterMockup(displayCombo, roles);
    default:
      return renderWebMockup(displayCombo, roles, roleRotation);
  }
}
