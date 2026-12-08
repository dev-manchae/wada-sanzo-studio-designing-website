/**
 * Thin MVC Controller: Coordinates UI events, application services, URL hash sync,
 * clipboard / file downloads, and view rendering.
 */
import { normalizeHex } from "../domain/colorMath.mjs";
import {
  exportAdobeAseBytes,
  exportCssVariables,
  exportPrintAndInteriorSpec,
  exportScssTokens,
  exportSvgPaletteCard,
  exportTailwindV4,
  exportW3CDesignTokensJson
} from "../services/exportService.mjs";
import { extractColorsFromImageFile } from "../services/imageSampler.mjs";
import {
  filterCombinations,
  findClosestColors,
  matchPalettesToColors
} from "../services/searchService.mjs";
import { loadUserState, saveUserState, validateUserState } from "../services/storageService.mjs";
import { initMotionController } from "../views/motionController.mjs";
import {
  esc,
  renderBoardsPanel,
  renderCatalogCards,
  renderMatcherPanel,
  renderPigmentsWall,
  renderStudioInspector,
  renderSwatchFilterPills
} from "../views/studioViews.mjs";

export function createAppController(catalog) {
  const motion = initMotionController();
  let userState = loadUserState();

  const initialHashMatch = /^#combo-(\d+)$/.exec(window.location.hash);
  const initialComboId =
    initialHashMatch && catalog.comboById.has(Number(initialHashMatch[1]))
      ? Number(initialHashMatch[1])
      : 142;

  const state = {
    activeTab: "catalog",
    selectedId: catalog.comboById.has(initialComboId) ? initialComboId : catalog.combinations[0].id,
    discipline: "web",
    roleRotation: 0,
    cvdMode: "normal",
    query: "",
    size: "all",
    swatch: "all",
    temperature: "all",
    mood: "all",
    minContrast: 0,
    colorId: null,
    sortBy: "id",
    visibleLimit: 36,
    exportFormat: "css",
    matcherHex: "#c94a3d",
    extractedColors: [],
    matcherStatus: ""
  };

  const els = {
    nav: document.getElementById("primary-nav"),
    explorerContent: document.getElementById("explorer-content"),
    filterBar: document.getElementById("catalog-filter-bar"),
    swatchPills: document.getElementById("swatch-pills"),
    resultsMeta: document.getElementById("results-meta"),
    studioPanel: document.getElementById("studio-panel"),
    searchInput: document.getElementById("search-input"),
    sizeSelect: document.getElementById("size-select"),
    tempSelect: document.getElementById("temp-select"),
    moodSelect: document.getElementById("mood-select"),
    sortSelect: document.getElementById("sort-select"),
    aaOnlyBtn: document.getElementById("aa-only-btn"),
    themeBtn: document.getElementById("theme-toggle-btn"),
    bgBtn: document.getElementById("bg-cycle-btn"),
    grainBtn: document.getElementById("grain-toggle-btn"),
    motionBtn: document.getElementById("motion-toggle-btn"),
    exportModal: document.getElementById("export-modal"),
    guideModal: document.getElementById("guide-modal"),
    exportCode: document.getElementById("export-code-pre"),
    exportTitle: document.getElementById("export-modal-title"),
    exportTabs: document.getElementById("export-format-tabs"),
    toast: document.getElementById("toast")
  };

  let toastTimer = 0;
  function showToast(message) {
    els.toast.innerHTML = `
      <svg class="copy-check" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="100" />
      </svg>
      <span>${esc(message)}</span>
    `;
    els.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-visible"), 2000);
  }

  function applyPrefs() {
    const root = document.documentElement;
    const { theme, bgMode, grain, reducedMotion } = userState.prefs;
    root.dataset.theme = theme;
    root.dataset.bg = bgMode;
    root.dataset.grain = String(grain);
    root.dataset.reducedMotion = String(reducedMotion);

    els.themeBtn.textContent = theme === "washi" ? "Ink Dark" : "Washi Light";
    els.themeBtn.setAttribute("aria-pressed", String(theme === "ink"));

    const bgLabels = { clean: "BG: Clean", aurora: "BG: Aurora", spotlight: "BG: Spotlight" };
    els.bgBtn.textContent = bgLabels[bgMode] || "BG: Clean";

    els.grainBtn.setAttribute("aria-pressed", String(grain));
    els.motionBtn.setAttribute("aria-pressed", String(reducedMotion));
  }

  function persistUserState() {
    saveUserState(userState);
  }

  function getSelectedCombo() {
    return catalog.comboById.get(state.selectedId) || catalog.combinations[0];
  }

  function renderStudio() {
    const combo = getSelectedCombo();
    motion.syncAtmosphereColors(combo.colors);
    els.studioPanel.innerHTML = renderStudioInspector(combo, state, userState);

    const cvdSelect = document.getElementById("cvd-select");
    if (cvdSelect) {
      cvdSelect.addEventListener("change", () => {
        state.cvdMode = cvdSelect.value;
        renderStudio();
      });
    }

    const noteInput = document.getElementById("combo-note-input");
    if (noteInput) {
      noteInput.addEventListener("input", () => {
        const val = noteInput.value.trim();
        if (val) userState.notes[combo.id] = val.slice(0, 400);
        else delete userState.notes[combo.id];
        persistUserState();
      });
    }
  }

  function renderExplorer() {
    const favoritesSet = new Set(userState.favorites);
    els.filterBar.hidden = state.activeTab !== "catalog" && state.activeTab !== "pigments";

    // Hide combination-only selects when viewing the 159 Pigments wall
    const isCatalog = state.activeTab === "catalog";
    els.sizeSelect.hidden = !isCatalog;
    els.tempSelect.hidden = !isCatalog;
    els.moodSelect.hidden = !isCatalog;
    els.sortSelect.hidden = !isCatalog;
    els.aaOnlyBtn.hidden = !isCatalog;

    els.swatchPills.innerHTML = renderSwatchFilterPills(state.swatch);

    if (state.activeTab === "catalog") {
      const combos = filterCombinations(catalog, state);
      const pigmentBadge =
        state.colorId !== null && catalog.colorById.has(state.colorId)
          ? ` · Pigment: <strong>${esc(catalog.colorById.get(state.colorId).name)}</strong> <button type="button" class="btn btn-ghost btn-sm" data-action="clear-pigment-filter">&times; Clear</button>`
          : "";
      els.resultsMeta.innerHTML = `
        <span>Showing <strong>${Math.min(combos.length, state.visibleLimit)}</strong> of <strong>${combos.length}</strong> combinations${pigmentBadge}</span>
        <span>${catalog.colors.length} authentic Sanzo Wada pigments</span>
      `;
      els.explorerContent.innerHTML = renderCatalogCards(combos, {
        selectedId: state.selectedId,
        favoritesSet,
        visibleLimit: state.visibleLimit
      });
    } else if (state.activeTab === "pigments") {
      els.resultsMeta.innerHTML = `
        <span>Click any pigment to explore every historical combination built around it.</span>
        <span>159 pigments · 6 swatch families</span>
      `;
      els.explorerContent.innerHTML = renderPigmentsWall(catalog.colors, {
        swatchFilter: state.swatch,
        query: state.query
      });
    } else if (state.activeTab === "matcher") {
      const targetList =
        state.extractedColors.length > 0
          ? state.extractedColors.map((c) => c.rgb)
          : [
              [
                parseInt(state.matcherHex.slice(1, 3), 16),
                parseInt(state.matcherHex.slice(3, 5), 16),
                parseInt(state.matcherHex.slice(5, 7), 16)
              ]
            ];
      const closestColors = findClosestColors(catalog, targetList[0], 6);
      const matchedPalettes = matchPalettesToColors(catalog, targetList, 12);

      els.resultsMeta.innerHTML = `<span>Perceptual CIEDE2000 matching active</span><span>Offline client-side engine</span>`;
      els.explorerContent.innerHTML = renderMatcherPanel({
        targetHex: state.matcherHex,
        extractedColors: state.extractedColors,
        closestColors,
        matchedPalettes,
        selectedId: state.selectedId,
        favoritesSet,
        statusMessage: state.matcherStatus
      });
      bindMatcherEvents();
    } else if (state.activeTab === "boards") {
      els.resultsMeta.innerHTML = `<span>Saved locally in your browser · Exportable JSON</span><span>${userState.favorites.length} starred</span>`;
      els.explorerContent.innerHTML = renderBoardsPanel(catalog, userState, state.selectedId);
      bindBoardEvents();
    }
  }

  function bindMatcherEvents() {
    const colorPicker = document.getElementById("matcher-color-input");
    const hexInput = document.getElementById("matcher-hex-input");
    const fileInput = document.getElementById("image-upload-input");
    const dropzone = document.getElementById("image-dropzone");

    if (colorPicker && hexInput) {
      colorPicker.addEventListener("input", () => {
        hexInput.value = colorPicker.value;
      });
      colorPicker.addEventListener("change", () => {
        state.matcherHex = colorPicker.value;
        state.extractedColors = [];
        state.matcherStatus = "";
        renderExplorer();
      });
    }

    async function handleFile(file) {
      if (!file) return;
      state.matcherStatus = "Extracting dominant pigments locally...";
      renderExplorer();
      try {
        const extracted = await extractColorsFromImageFile(file, 4);
        if (extracted.length === 0) throw new Error("No opaque pixels found in image.");
        state.extractedColors = extracted;
        state.matcherHex = extracted[0].hex;
        state.matcherStatus = `Extracted ${extracted.length} dominant colors from "${file.name}"`;
        showToast(`Matched ${extracted.length} colors from image`);
      } catch (err) {
        state.matcherStatus = err.message || "Could not process image.";
      }
      renderExplorer();
    }

    if (fileInput) {
      fileInput.addEventListener("change", () => handleFile(fileInput.files?.[0]));
    }
    if (dropzone) {
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        handleFile(e.dataTransfer?.files?.[0]);
      });
    }
  }

  function bindBoardEvents() {
    const form = document.getElementById("create-board-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameEl = document.getElementById("new-board-name");
        const noteEl = document.getElementById("new-board-note");
        const name = nameEl.value.trim();
        if (!name) return;
        userState.boards.unshift({
          id: `board-${Date.now()}`,
          name: name.slice(0, 60),
          note: noteEl.value.trim().slice(0, 240),
          comboIds: [state.selectedId]
        });
        persistUserState();
        showToast(`Created board "${name}"`);
        renderExplorer();
      });
    }

    const importInput = document.getElementById("import-workspace-input");
    if (importInput) {
      importInput.addEventListener("change", async () => {
        const file = importInput.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          userState = validateUserState(JSON.parse(text));
          persistUserState();
          applyPrefs();
          renderExplorer();
          renderStudio();
          showToast("Workspace boards restored");
        } catch {
          showToast("Invalid workspace JSON file");
        }
      });
    }
  }

  function getExportPayload(format) {
    const combo = getSelectedCombo();
    switch (format) {
      case "tailwind":
        return { text: exportTailwindV4(combo, state.roleRotation), ext: "css" };
      case "scss":
        return { text: exportScssTokens(combo, state.roleRotation), ext: "scss" };
      case "json":
        return { text: exportW3CDesignTokensJson(combo, state.roleRotation), ext: "json" };
      case "print":
        return { text: exportPrintAndInteriorSpec(combo, state.roleRotation), ext: "txt" };
      default:
        return { text: exportCssVariables(combo, state.roleRotation), ext: "css" };
    }
  }

  function renderExportModal() {
    const combo = getSelectedCombo();
    els.exportTitle.textContent = `Export Combination #${combo.id} (${combo.mood})`;
    const { text } = getExportPayload(state.exportFormat);
    els.exportCode.textContent = text;
    els.exportTabs.querySelectorAll("button[data-export-fmt]").forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.exportFmt === state.exportFormat));
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyToClipboard(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label || `Copied ${text}`);
    } catch {
      showToast("Clipboard unavailable — select and copy manually");
    }
  }

  function selectCombo(id) {
    if (!catalog.comboById.has(id)) return;
    state.selectedId = id;
    state.roleRotation = 0;
    if (window.location.hash !== `#combo-${id}`) {
      history.replaceState(null, "", `#combo-${id}`);
    }
    renderStudio();
    renderExplorer();
  }

  // Global Delegated Click Handler
  document.addEventListener("click", (e) => {
    const target = e.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;

    if (action === "select-combo") {
      selectCombo(Number(target.dataset.comboId));
    } else if (action === "set-tab") {
      state.activeTab = target.dataset.tab;
      els.nav.querySelectorAll("button[data-tab]").forEach((b) => {
        b.setAttribute("aria-selected", String(b === target));
      });
      motion.updateSegmentedThumb(els.nav);
      renderExplorer();
    } else if (action === "set-swatch") {
      state.swatch = target.dataset.swatch;
      state.visibleLimit = 36;
      renderExplorer();
    } else if (action === "filter-by-pigment") {
      state.colorId = Number(target.dataset.colorId);
      state.activeTab = "catalog";
      state.swatch = "all";
      state.visibleLimit = 48;
      els.nav.querySelectorAll("button[data-tab]").forEach((b) => {
        b.setAttribute("aria-selected", String(b.dataset.tab === "catalog"));
      });
      motion.updateSegmentedThumb(els.nav);
      const matches = filterCombinations(catalog, state);
      if (matches.length > 0) selectCombo(matches[0].id);
      else renderExplorer();
    } else if (action === "clear-pigment-filter") {
      state.colorId = null;
      renderExplorer();
    } else if (action === "reset-filters") {
      state.query = "";
      state.size = "all";
      state.swatch = "all";
      state.temperature = "all";
      state.mood = "all";
      state.minContrast = 0;
      state.colorId = null;
      state.sortBy = "id";
      state.visibleLimit = 36;
      els.searchInput.value = "";
      els.sizeSelect.value = "all";
      els.tempSelect.value = "all";
      els.moodSelect.value = "all";
      els.sortSelect.value = "id";
      els.aaOnlyBtn.setAttribute("aria-pressed", "false");
      renderExplorer();
    } else if (action === "load-more") {
      state.visibleLimit += 48;
      renderExplorer();
    } else if (action === "surprise-me") {
      const pool = filterCombinations(catalog, state);
      const list = pool.length > 0 ? pool : catalog.combinations;
      const pick = list[Math.floor(Math.random() * list.length)];
      selectCombo(pick.id);
      showToast(`Inspired by Combination #${pick.id}`);
    } else if (action === "set-discipline") {
      state.discipline = target.dataset.discipline;
      renderStudio();
    } else if (action === "rotate-roles") {
      const combo = getSelectedCombo();
      state.roleRotation = (state.roleRotation + 1) % combo.size;
      renderStudio();
    } else if (action === "toggle-favorite") {
      const id = state.selectedId;
      const idx = userState.favorites.indexOf(id);
      if (idx >= 0) {
        userState.favorites.splice(idx, 1);
        showToast(`Removed #${id} from favorites`);
      } else {
        userState.favorites.unshift(id);
        showToast(`Saved Combination #${id}`);
      }
      persistUserState();
      renderStudio();
      renderExplorer();
    } else if (action === "copy-text") {
      copyToClipboard(target.dataset.copy, `Copied ${target.dataset.copy}`);
    } else if (action === "run-hex-match") {
      const hexEl = document.getElementById("matcher-hex-input");
      const norm = normalizeHex(hexEl?.value || "");
      if (!norm) {
        showToast("Enter a valid 6-digit HEX (e.g. #c94a3d)");
        return;
      }
      state.matcherHex = norm;
      state.extractedColors = [];
      state.matcherStatus = "";
      renderExplorer();
    } else if (action === "add-active-to-board") {
      const board = userState.boards.find((b) => b.id === target.dataset.boardId);
      if (board && !board.comboIds.includes(state.selectedId)) {
        board.comboIds.unshift(state.selectedId);
        persistUserState();
        showToast(`Added #${state.selectedId} to "${board.name}"`);
        renderExplorer();
      }
    } else if (action === "remove-from-board") {
      const board = userState.boards.find((b) => b.id === target.dataset.boardId);
      const cid = Number(target.dataset.comboId);
      if (board) {
        board.comboIds = board.comboIds.filter((id) => id !== cid);
        persistUserState();
        renderExplorer();
      }
    } else if (action === "delete-board") {
      userState.boards = userState.boards.filter((b) => b.id !== target.dataset.boardId);
      persistUserState();
      renderExplorer();
    } else if (action === "export-workspace-json") {
      const blob = new Blob([JSON.stringify(userState, null, 2)], { type: "application/json" });
      downloadBlob(blob, "wada-sanzo-studio-boards.json");
      showToast("Downloaded workspace JSON");
    } else if (action === "open-export") {
      renderExportModal();
      els.exportModal.hidden = false;
    } else if (action === "close-export") {
      els.exportModal.hidden = true;
    } else if (action === "open-guide") {
      els.guideModal.hidden = false;
    } else if (action === "close-guide") {
      els.guideModal.hidden = true;
    } else if (action === "set-export-fmt") {
      state.exportFormat = target.dataset.exportFmt;
      renderExportModal();
    } else if (action === "copy-export-code") {
      const { text } = getExportPayload(state.exportFormat);
      copyToClipboard(text, `Copied ${state.exportFormat.toUpperCase()} tokens`);
    } else if (action === "download-export-code") {
      const combo = getSelectedCombo();
      const { text, ext } = getExportPayload(state.exportFormat);
      downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `wada-sanzo-${combo.id}.${ext}`);
      showToast(`Downloaded wada-sanzo-${combo.id}.${ext}`);
    } else if (action === "download-svg-card") {
      const combo = getSelectedCombo();
      const svg = exportSvgPaletteCard(combo);
      downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `wada-sanzo-${combo.id}-spec.svg`);
      showToast(`Downloaded Figma/Vector SVG card`);
    } else if (action === "download-ase") {
      const combo = getSelectedCombo();
      const bytes = exportAdobeAseBytes(combo);
      downloadBlob(new Blob([bytes], { type: "application/octet-stream" }), `wada-sanzo-${combo.id}.ase`);
      showToast(`Downloaded Adobe Swatch (.ase)`);
    }
  });

  // Topbar & Filter Input Bindings
  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    state.visibleLimit = 36;
    renderExplorer();
  });

  els.sizeSelect.addEventListener("change", () => {
    state.size = els.sizeSelect.value;
    state.visibleLimit = 36;
    renderExplorer();
  });

  els.tempSelect.addEventListener("change", () => {
    state.temperature = els.tempSelect.value;
    state.visibleLimit = 36;
    renderExplorer();
  });

  els.moodSelect.addEventListener("change", () => {
    state.mood = els.moodSelect.value;
    state.visibleLimit = 36;
    renderExplorer();
  });

  els.sortSelect.addEventListener("change", () => {
    state.sortBy = els.sortSelect.value;
    renderExplorer();
  });

  els.aaOnlyBtn.addEventListener("click", () => {
    state.minContrast = state.minContrast >= 4.5 ? 0 : 4.5;
    els.aaOnlyBtn.setAttribute("aria-pressed", String(state.minContrast >= 4.5));
    renderExplorer();
  });

  els.themeBtn.addEventListener("click", () => {
    userState.prefs.theme = userState.prefs.theme === "washi" ? "ink" : "washi";
    persistUserState();
    applyPrefs();
  });

  els.bgBtn.addEventListener("click", () => {
    const order = ["clean", "aurora", "spotlight"];
    const next = order[(order.indexOf(userState.prefs.bgMode) + 1) % order.length];
    userState.prefs.bgMode = next;
    persistUserState();
    applyPrefs();
  });

  els.grainBtn.addEventListener("click", () => {
    userState.prefs.grain = !userState.prefs.grain;
    persistUserState();
    applyPrefs();
  });

  els.motionBtn.addEventListener("click", () => {
    userState.prefs.reducedMotion = !userState.prefs.reducedMotion;
    persistUserState();
    applyPrefs();
  });

  // Close modals on backdrop click or Escape + keyboard shortcuts
  els.exportModal.addEventListener("click", (e) => {
    if (e.target === els.exportModal) els.exportModal.hidden = true;
  });

  if (els.guideModal) {
    els.guideModal.addEventListener("click", (e) => {
      if (e.target === els.guideModal) els.guideModal.hidden = true;
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.exportModal.hidden) els.exportModal.hidden = true;
      if (els.guideModal && !els.guideModal.hidden) els.guideModal.hidden = true;
      return;
    }
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const k = e.key.toLowerCase();
    if (e.key === "/") {
      e.preventDefault();
      els.searchInput?.focus();
    } else if (e.key === "?") {
      if (els.guideModal) els.guideModal.hidden = !els.guideModal.hidden;
    } else if (k === "r") {
      const pool = filterCombinations(catalog, state);
      const list = pool.length > 0 ? pool : catalog.combinations;
      const pick = list[Math.floor(Math.random() * list.length)];
      selectCombo(pick.id);
      showToast(`Random pick: Combination No. ${String(pick.id).padStart(3, "0")}`);
    } else if (k === "s") {
      const combo = getSelectedCombo();
      state.roleRotation = (state.roleRotation + 1) % combo.size;
      renderStudio();
      showToast("Swapped 60-30-10 color roles");
    } else if (k === "e") {
      renderExportModal();
      els.exportModal.hidden = false;
    } else if (k === "d") {
      userState.prefs.theme = userState.prefs.theme === "washi" ? "ink" : "washi";
      persistUserState();
      applyPrefs();
    }
  });

  window.addEventListener("resize", () => motion.updateSegmentedThumb(els.nav));

  // Initial Render
  applyPrefs();
  renderExplorer();
  renderStudio();
  requestAnimationFrame(() => motion.updateSegmentedThumb(els.nav));
}
