/**
 * Presentation Layer: Catalog Grid, 159 Pigments Wall, Perceptual Matcher,
 * Project Boards, Inspector Swatch Ribbon, and Export Modal views.
 * Strictly escapes all interpolated text to prevent XSS.
 */
import { SWATCH_FAMILIES, allocateDesignRoles } from "../domain/catalogIndex.mjs";
import { bestTextInk, rgbToHex, simulateColorBlindness } from "../domain/colorMath.mjs";
import { renderContrastMatrix } from "./contrastView.mjs";
import { renderDesignMockup } from "./mockupsView.mjs";

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSkeletonGrid(count = 9) {
  return Array.from({ length: count })
    .map(() => `<div class="skeleton-shimmer" style="height:152px;"></div>`)
    .join("");
}

export function renderCatalogCards(combos, { selectedId, favoritesSet, visibleLimit = 36 }) {
  if (combos.length === 0) {
    return `
      <div class="empty-state">
        <p style="margin:0 0 10px; font-weight:600; color:var(--text-primary);">No matching Wada Sanzo combinations</p>
        <p style="margin:0 0 14px; font-size:0.84rem;">Try clearing one of your active filters or searching a pigment name like <em>Vermilion</em>, <em>Indigo</em>, or <em>Ochre</em>.</p>
        <button type="button" class="btn btn-primary" data-action="reset-filters">Reset Filters</button>
      </div>
    `;
  }

  const slice = combos.slice(0, visibleLimit);
  const cardsHtml = slice
    .map((combo) => {
      const isSelected = combo.id === selectedId;
      const isFav = favoritesSet.has(combo.id);
      const strips = combo.colors
        .map(
          (c) =>
            `<span class="card-strip" style="background:${esc(c.hex)};" title="${esc(c.name)} (${esc(c.hex)})"></span>`
        )
        .join("");

      return `
        <button
          type="button"
          class="palette-card glow-surface ${isSelected ? "is-selected" : ""}"
          data-action="select-combo"
          data-combo-id="${combo.id}"
          aria-pressed="${isSelected}"
        >
          <span class="card-strips">${strips}</span>
          <span class="card-body">
            <span class="card-top-line">
              <span class="combo-num">No. ${String(combo.id).padStart(3, "0")}</span>
              <span class="card-meta-right">
                ${combo.hasAA ? `<span class="aa-dot" data-tip="Includes a WCAG AA legible contrast pair">AA</span>` : ""}
                <span>${combo.size}c</span>
                ${isFav ? `<span class="fav-star" aria-label="Favorited">&#9733;</span>` : ""}
              </span>
            </span>
            <span style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="card-names">${esc(combo.colors.map((c) => c.name).join(" · "))}</span>
              <span class="card-hover-cue" aria-hidden="true">Inspect &rarr;</span>
            </span>
          </span>
        </button>
      `;
    })
    .join("");

  const loadMoreHtml =
    combos.length > visibleLimit
      ? `<div class="load-more-wrap"><button type="button" class="btn" data-action="load-more">Show More (${combos.length - visibleLimit} remaining)</button></div>`
      : "";

  return `<div class="palette-grid">${cardsHtml}</div>${loadMoreHtml}`;
}

export function renderPigmentsWall(colors, { swatchFilter = "all", query = "" }) {
  const q = query.trim().toLowerCase();
  const filtered = colors.filter((c) => {
    if (swatchFilter !== "all" && c.swatch !== Number(swatchFilter)) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.hex.includes(q)) return false;
    return true;
  });

  if (filtered.length === 0) {
    return `<div class="empty-state">No pigments match your filter.</div>`;
  }

  return `
    <div class="pigment-grid reveal-in">
      ${filtered
        .map(
          (c) => `
          <button
            type="button"
            class="pigment-tile glow-surface"
            data-action="filter-by-pigment"
            data-color-id="${c.id}"
            title="Show all ${c.combinations.length} combinations containing ${esc(c.name)}"
          >
            <span class="pigment-color-block" style="background:${esc(c.hex)}; color:${esc(c.textInk)};">
              <span>${esc(c.hex.toUpperCase())}</span>
              <span>CMYK ${c.cmyk[0]}/${c.cmyk[1]}</span>
            </span>
            <span class="pigment-meta">
              <div class="pigment-name">${esc(c.name)}</div>
              <div class="pigment-count">${c.combinations.length} ${c.combinations.length === 1 ? "combination" : "combinations"} · ${esc(c.swatchLabel)}</div>
            </span>
          </button>
        `
        )
        .join("")}
    </div>
  `;
}

export function renderMatcherPanel({
  targetHex,
  extractedColors,
  closestColors,
  matchedPalettes,
  selectedId,
  favoritesSet,
  statusMessage
}) {
  const extractedHtml =
    extractedColors.length > 0
      ? `
        <div class="extracted-row">
          ${extractedColors
            .map(
              (c) => `
              <span class="extracted-pill">
                <span class="swatch-dot" style="background:${esc(c.hex)}; width:14px; height:14px;"></span>
                ${esc(c.hex.toUpperCase())}
              </span>
            `
            )
            .join("")}
        </div>
      `
      : "";

  const closestHtml = closestColors
    .map(
      ({ color, distance }) => `
        <button
          type="button"
          class="pigment-tile glow-surface"
          data-action="filter-by-pigment"
          data-color-id="${color.id}"
        >
          <span class="pigment-color-block" style="background:${esc(color.hex)}; color:${esc(color.textInk)};">
            <span>${esc(color.hex.toUpperCase())}</span>
            <span>&Delta;E ${distance}</span>
          </span>
          <span class="pigment-meta">
            <div class="pigment-name">${esc(color.name)}</div>
            <div class="pigment-count">${color.combinations.length} palettes</div>
          </span>
        </button>
      `
    )
    .join("");

  const paletteCardsHtml = matchedPalettes
    .map(({ combo, matchPercent }) => {
      const isSelected = combo.id === selectedId;
      const isFav = favoritesSet.has(combo.id);
      const strips = combo.colors
        .map((c) => `<span class="card-strip" style="background:${esc(c.hex)};"></span>`)
        .join("");

      return `
        <button
          type="button"
          class="palette-card glow-surface ${isSelected ? "is-selected" : ""}"
          data-action="select-combo"
          data-combo-id="${combo.id}"
        >
          <span class="card-strips">${strips}</span>
          <span class="card-body">
            <span class="card-top-line">
              <span class="combo-num">#${combo.id}</span>
              <span class="badge-mini badge-aa">${matchPercent}% match ${isFav ? "★" : ""}</span>
            </span>
            <span class="card-names">${esc(combo.colors.map((c) => c.name).join(" · "))}</span>
          </span>
        </button>
      `;
    })
    .join("");

  return `
    <div class="matcher-box reveal-in">
      <div class="matcher-controls">
        <div class="matcher-card">
          <strong style="font-size:0.86rem;">Match Any Brand / Paint HEX (CIEDE2000)</strong>
          <div class="color-picker-row">
            <input type="color" id="matcher-color-input" class="native-color-input" value="${esc(targetHex)}" aria-label="Pick color to match" />
            <input type="text" id="matcher-hex-input" class="hex-input" value="${esc(targetHex)}" maxlength="7" aria-label="HEX color code" />
            <button type="button" class="btn btn-primary" data-action="run-hex-match">Match</button>
          </div>
          <span style="font-size:0.74rem; color:var(--text-muted);">Finds perceptually nearest Sanzo Wada pigments &amp; palettes in CIELAB space.</span>
        </div>

        <div class="matcher-card">
          <strong style="font-size:0.86rem;">Extract From Inspiration Photo (100% Local)</strong>
          <label class="dropzone" id="image-dropzone">
            <input type="file" id="image-upload-input" accept="image/*" class="sr-only" />
            Drop an interior, outfit, artwork, or brand image here — or <strong>click to browse</strong>
          </label>
          ${statusMessage ? `<span style="font-size:0.75rem; color:var(--accent);">${esc(statusMessage)}</span>` : ""}
          ${extractedHtml}
        </div>
      </div>

      <div>
        <h3 style="margin:0 0 10px; font-size:0.9rem;">Closest Authentic Wada Sanzo Pigments</h3>
        <div class="pigment-grid">${closestHtml}</div>
      </div>

      <div>
        <h3 style="margin:0 0 10px; font-size:0.9rem;">Best Matching Historical Combinations</h3>
        <div class="palette-grid">${paletteCardsHtml}</div>
      </div>
    </div>
  `;
}

export function renderBoardsPanel(catalog, userState, selectedId) {
  const favCombos = userState.favorites
    .map((id) => catalog.comboById.get(id))
    .filter(Boolean);

  const favHtml =
    favCombos.length > 0
      ? renderCatalogCards(favCombos, {
          selectedId,
          favoritesSet: new Set(userState.favorites),
          visibleLimit: 60
        })
      : `<div class="empty-state">No favorite combinations yet. Click <strong>Save</strong> in the Studio inspector to star any palette.</div>`;

  const boardsHtml = userState.boards
    .map((board) => {
      const combos = board.comboIds.map((id) => catalog.comboById.get(id)).filter(Boolean);
      const miniList =
        combos.length > 0
          ? combos
              .map(
                (combo) => `
                <div style="display:flex; align-items:center; gap:8px; justify-content:space-between; padding:6px 8px; border-radius:9px; background:var(--bg-subtle);">
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:3px 6px; gap:8px;" data-action="select-combo" data-combo-id="${combo.id}">
                    <span style="display:inline-flex; width:56px; height:18px; border-radius:5px; overflow:hidden; border:1px solid var(--border-subtle);">
                      ${combo.colors.map((c) => `<span style="flex:1; background:${esc(c.hex)};"></span>`).join("")}
                    </span>
                    <span class="mono">#${combo.id}</span>
                    <span style="color:var(--text-muted); font-weight:500;">${esc(combo.colors[0].name)}…</span>
                  </button>
                  <button type="button" class="btn btn-ghost btn-sm" data-action="remove-from-board" data-board-id="${esc(board.id)}" data-combo-id="${combo.id}" aria-label="Remove #${combo.id} from ${esc(board.name)}">&times;</button>
                </div>
              `
              )
              .join("")
          : `<span style="font-size:0.78rem; color:var(--text-muted);">Empty board — add the active palette using the button above.</span>`;

      return `
        <div class="board-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <div>
              <strong style="font-family:var(--font-serif); font-size:1.05rem;">${esc(board.name)}</strong>
              <span style="margin-left:8px; font-size:0.74rem; color:var(--text-muted);">${combos.length} palettes</span>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-sm" data-action="add-active-to-board" data-board-id="${esc(board.id)}">+ Add Active #${selectedId}</button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="delete-board" data-board-id="${esc(board.id)}">Delete</button>
            </div>
          </div>
          ${board.note ? `<p style="margin:0; font-size:0.78rem; color:var(--text-muted);">${esc(board.note)}</p>` : ""}
          <div style="display:grid; gap:6px;">${miniList}</div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="boards-list reveal-in">
      <div class="board-card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <strong style="font-size:0.9rem;">Create Project Palette Board</strong>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-sm" data-action="export-workspace-json">Backup JSON</button>
            <label class="btn btn-sm" style="cursor:pointer;">
              Restore JSON
              <input type="file" id="import-workspace-input" accept="application/json" class="sr-only" />
            </label>
          </div>
        </div>
        <form id="create-board-form" style="display:flex; flex-wrap:wrap; gap:8px;">
          <input type="text" id="new-board-name" class="search-input" style="padding-left:12px; flex:1 1 180px;" placeholder="e.g., Matcha Packaging, Autumn Lookbook..." maxlength="60" required />
          <input type="text" id="new-board-note" class="search-input" style="padding-left:12px; flex:1 1 200px;" placeholder="Optional client or room note..." maxlength="240" />
          <button type="submit" class="btn btn-primary">Create Board</button>
        </form>
      </div>

      <div>
        <h3 style="margin:0 0 10px; font-size:0.92rem;">Project Boards (${userState.boards.length})</h3>
        <div class="boards-list">${boardsHtml}</div>
      </div>

      <div>
        <h3 style="margin:8px 0 10px; font-size:0.92rem;">Starred Favorites (${favCombos.length})</h3>
        ${favHtml}
      </div>
    </div>
  `;
}

export function renderStudioInspector(combo, state, userState) {
  const isFav = userState.favorites.includes(combo.id);
  const roles = allocateDesignRoles(combo.colors, state.roleRotation);
  const roleByColorId = new Map([
    [roles.surface.id, "60% Field"],
    [roles.secondary.id, "30% Mass"],
    [roles.accent.id, "10% Accent"]
  ]);
  if (combo.size >= 4 && !roleByColorId.has(roles.detail.id)) {
    roleByColorId.set(roles.detail.id, "Detail");
  }

  const swatchesHtml = combo.colors
    .map((c) => {
      const simRgb = state.cvdMode === "normal" ? c.rgb : simulateColorBlindness(c.rgb, state.cvdMode);
      const dispHex = state.cvdMode === "normal" ? c.hex : rgbToHex(simRgb);
      const dispInk = bestTextInk(simRgb);
      const roleLabel = roleByColorId.get(c.id) || "Pigment";

      return `
        <div class="inspector-chip glow-surface">
          <button
            type="button"
            class="inspector-chip-color"
            style="background:${esc(dispHex)}; color:${esc(dispInk)};"
            data-action="copy-text"
            data-copy="${esc(c.hex.toUpperCase())}"
            data-tip="Click to copy ${esc(c.name)} (${esc(c.hex.toUpperCase())})"
          >
            <span class="chip-role-pill">${esc(roleLabel)}</span>
            <span class="chip-hex-line">
              <span>${esc(c.hex.toUpperCase())}</span>
              <span class="chip-copy-tag">Copy</span>
            </span>
          </button>
          <div class="inspector-chip-details">
            <span class="chip-name">${esc(c.name)}</span>
            <button type="button" class="chip-code-btn" data-action="copy-text" data-copy="rgb(${c.rgb.join(", ")})" data-tip="Click to copy RGB value">RGB ${c.rgb.join(", ")}</button>
            <button type="button" class="chip-code-btn" data-action="copy-text" data-copy="cmyk(${c.cmyk.join("%, ")}%)" data-tip="Click to copy print CMYK formula">CMYK ${c.cmyk.join("/")}</button>
            <button type="button" class="chip-code-btn" data-action="copy-text" data-copy="${esc(c.oklchCss)}" data-tip="Click to copy modern CSS OKLCH">${esc(c.oklchCss)}</button>
          </div>
        </div>
      `;
    })
    .join("");

  const disciplines = [
    { id: "web", label: "Web & UI", tip: "Preview palette on a modern editorial web interface" },
    { id: "branding", label: "Branding & Pack", tip: "Preview on rigid packaging, embossed seal, and business card" },
    { id: "fashion", label: "Fashion & Textile", tip: "Preview on layered garments and woven kasuri textile" },
    { id: "interior", label: "Interior", tip: "Preview 60-30-10 wall, sofa, rug, and art room balance" },
    { id: "poster", label: "Graphic Poster", tip: "Preview on a Japanese-Swiss modernist exhibition poster" }
  ];

  const noteVal = userState.notes[combo.id] || "";

  return `
    <div class="studio-header">
      <div>
        <div class="studio-eyebrow">Plate No. ${String(combo.id).padStart(3, "0")} · ${combo.size} Pigments · ${esc(combo.mood)} · Max ${combo.maxContrast}:1</div>
        <h2 class="studio-title">Combination No. ${String(combo.id).padStart(3, "0")}</h2>
      </div>
      <div class="studio-actions">
        <button type="button" class="btn btn-sm" data-action="toggle-favorite" aria-pressed="${isFav}" data-tip="Save or remove from your starred Favorites">
          ${isFav ? "&#9733; Saved" : "&#9734; Save"}
        </button>
        <button type="button" class="btn btn-sm" data-action="rotate-roles" data-tip="Cycle 60% Field / 30% Mass / 10% Accent roles" data-key="S">
          Swap Roles
        </button>
        <button type="button" class="btn btn-primary btn-sm" data-action="open-export" data-tip="Export CSS, Tailwind, JSON, Vector .SVG, or Adobe .ASE" data-key="E">
          Export / .ASE
        </button>
      </div>
    </div>

    <div class="inspector-swatches">${swatchesHtml}</div>

    <div class="studio-bar">
      <div class="discipline-tabs" role="tablist" aria-label="Design discipline preview">
        ${disciplines
          .map(
            (d) => `
            <button
              type="button"
              role="tab"
              class="discipline-tab"
              data-action="set-discipline"
              data-discipline="${d.id}"
              data-tip="${esc(d.tip)}"
              aria-selected="${state.discipline === d.id}"
            >${d.label}</button>
          `
          )
          .join("")}
      </div>

      <select class="select-control" id="cvd-select" aria-label="Color vision simulation" data-tip="Simulate color-vision deficiency across swatches &amp; mockups">
        <option value="normal" ${state.cvdMode === "normal" ? "selected" : ""}>Vision: Normal</option>
        <option value="protanopia" ${state.cvdMode === "protanopia" ? "selected" : ""}>Sim: Protanopia</option>
        <option value="deuteranopia" ${state.cvdMode === "deuteranopia" ? "selected" : ""}>Sim: Deuteranopia</option>
        <option value="tritanopia" ${state.cvdMode === "tritanopia" ? "selected" : ""}>Sim: Tritanopia</option>
      </select>
    </div>

    <div class="mockup-stage">
      ${renderDesignMockup(combo, {
        discipline: state.discipline,
        roleRotation: state.roleRotation,
        cvdMode: state.cvdMode
      })}
    </div>

    <div class="contrast-section">
      <div class="contrast-head">
        <h3>WCAG 2.1 Contrast Matrix</h3>
        <span style="font-size:0.74rem; color:var(--text-muted);">AA &ge; 4.5:1 · AAA &ge; 7.0:1</span>
      </div>
      <div class="contrast-grid">
        ${renderContrastMatrix(combo, state.cvdMode)}
      </div>
    </div>

    <div class="note-box">
      <label for="combo-note-input" style="font-size:0.8rem; font-weight:600;">Personal Design Note for #${combo.id}</label>
      <textarea id="combo-note-input" class="note-input" placeholder="Record where to use this palette (e.g., cafe box sleeve, living room wall + oak sofa, hero section)..." maxlength="400">${esc(noteVal)}</textarea>
    </div>
  `;
}

export function renderSwatchFilterPills(activeSwatch) {
  return [
    `<button type="button" class="swatch-chip" data-action="set-swatch" data-swatch="all" aria-pressed="${activeSwatch === "all"}">All Families</button>`,
    ...SWATCH_FAMILIES.map(
      (f) => `
        <button type="button" class="swatch-chip" data-action="set-swatch" data-swatch="${f.id}" aria-pressed="${String(activeSwatch) === String(f.id)}">
          <span class="swatch-dot" style="background:${f.accent};"></span>
          ${esc(f.short)}
        </button>
      `
    )
  ].join("");
}
