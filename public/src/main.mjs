/**
 * Bootstrap Entrypoint: Shows GPU shimmer loading state, fetches canonical
 * Wada Sanzo dataset (works both statically on GitHub Pages and locally via .exe/server.mjs),
 * builds O(1) domain index, and mounts MVC controller.
 */
import { createAppController } from "./controllers/appController.mjs";
import { buildCatalog } from "./domain/catalogIndex.mjs";
import { renderSkeletonGrid } from "./views/studioViews.mjs";

async function loadDataset() {
  const candidates = ["./data/wada-sanzo-colors.json", "/api/colors"];
  let lastError = null;
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      lastError = new Error(`HTTP ${res.status} from ${url}`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Dataset unavailable");
}

async function boot() {
  const explorer = document.getElementById("explorer-content");
  if (explorer) {
    explorer.innerHTML = `<div class="palette-grid">${renderSkeletonGrid(9)}</div>`;
  }

  try {
    const rawColors = await loadDataset();
    const catalog = buildCatalog(rawColors);
    createAppController(catalog);

    // Lightweight keep-alive heartbeat ONLY when running locally (WadaSanzoStudio.exe / server.mjs)
    const isLocalhost =
      window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost";
    if (isLocalhost) {
      const ping = () => fetch("/ping", { cache: "no-store" }).catch(() => {});
      ping();
      window.setInterval(ping, 3000);
    }
  } catch (err) {
    if (explorer) {
      explorer.innerHTML = `
        <div class="empty-state">
          <p style="font-weight:700; color:var(--danger); margin:0 0 8px;">Unable to load Wada Sanzo catalog</p>
          <p style="margin:0; font-size:0.84rem;">Start the studio via <code>WadaSanzoStudio.exe</code> or <code>node server.mjs</code>.</p>
        </div>
      `;
    }
    console.error("[WadaSanzoStudio] Bootstrap error:", err);
  }
}

boot();
