/**
 * Creative Motion Lab Controller:
 * - rAF-throttled pointer tracker for spotlight grid & card radial glows
 * - Dynamic palette-to-CSS atmosphere variable sync
 * - Sliding segmented nav indicator
 * - Viewport-aware custom hover tooltip popover ([data-tip])
 * - Respects fine pointers and OS / user reduced-motion preferences
 */

export function initMotionController() {
  const root = document.documentElement;
  let rafId = 0;
  let lastEvent = null;

  const isReduced = () =>
    root.dataset.reducedMotion === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isFinePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function flushPointer() {
    rafId = 0;
    if (!lastEvent || !isFinePointer()) return;
    root.style.setProperty("--px", `${lastEvent.clientX}px`);
    root.style.setProperty("--py", `${lastEvent.clientY}px`);

    const cards = document.querySelectorAll(".glow-surface");
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      if (rect.bottom < -40 || rect.top > window.innerHeight + 40) continue;
      card.style.setProperty("--mx", `${lastEvent.clientX - rect.left}px`);
      card.style.setProperty("--my", `${lastEvent.clientY - rect.top}px`);
    }
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (isReduced()) return;
      lastEvent = e;
      if (!rafId) rafId = requestAnimationFrame(flushPointer);
    },
    { passive: true }
  );

  // Viewport-aware floating tooltip for any element with [data-tip]
  const tooltipEl = document.createElement("div");
  tooltipEl.className = "ws-tooltip";
  tooltipEl.setAttribute("role", "tooltip");
  document.body.appendChild(tooltipEl);

  let activeTipTarget = null;
  let tipTimer = 0;

  function hideTooltip() {
    clearTimeout(tipTimer);
    activeTipTarget = null;
    tooltipEl.classList.remove("is-visible");
  }

  function showTooltip(target) {
    const tip = target.getAttribute("data-tip");
    if (!tip) return;
    const key = target.getAttribute("data-key");
    tooltipEl.textContent = tip;
    if (key) {
      const kbd = document.createElement("kbd");
      kbd.textContent = key;
      tooltipEl.appendChild(kbd);
    }

    // Measure off-screen first then clamp cleanly inside viewport
    tooltipEl.style.left = "0px";
    tooltipEl.style.top = "0px";
    tooltipEl.classList.add("is-visible");

    const rect = target.getBoundingClientRect();
    const tipRect = tooltipEl.getBoundingClientRect();
    const gap = 8;

    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(12, Math.min(window.innerWidth - tipRect.width - 12, left));

    let top = rect.bottom + gap;
    if (top + tipRect.height > window.innerHeight - 12) {
      top = Math.max(12, rect.top - tipRect.height - gap);
    }

    tooltipEl.style.left = `${Math.round(left)}px`;
    tooltipEl.style.top = `${Math.round(top)}px`;
  }

  document.addEventListener("pointerover", (e) => {
    if (!isFinePointer()) return;
    const target = e.target.closest("[data-tip]");
    if (!target || target === activeTipTarget) return;
    clearTimeout(tipTimer);
    activeTipTarget = target;
    tipTimer = setTimeout(() => {
      if (activeTipTarget === target && document.contains(target)) {
        showTooltip(target);
      }
    }, 180);
  });

  document.addEventListener("pointerout", (e) => {
    if (!activeTipTarget) return;
    const leaving = e.target.closest("[data-tip]");
    if (leaving && !leaving.contains(e.relatedTarget)) {
      hideTooltip();
    }
  });

  document.addEventListener("focusin", (e) => {
    const target = e.target.closest?.("[data-tip]");
    if (target) {
      activeTipTarget = target;
      showTooltip(target);
    }
  });

  document.addEventListener("focusout", hideTooltip);
  document.addEventListener("pointerdown", hideTooltip);
  window.addEventListener("scroll", hideTooltip, { passive: true, capture: true });

  function syncAtmosphereColors(colors) {
    if (!Array.isArray(colors) || colors.length === 0) return;
    const c1 = colors[0]?.hex || "#c94a3d";
    const c2 = colors[1 % colors.length]?.hex || c1;
    const c3 = colors[2 % colors.length]?.hex || c2;
    const c4 = colors[3 % colors.length]?.hex || c1;
    root.style.setProperty("--pal-1", c1);
    root.style.setProperty("--pal-2", c2);
    root.style.setProperty("--pal-3", c3);
    root.style.setProperty("--pal-4", c4);
  }

  function updateSegmentedThumb(container) {
    if (!container) return;
    const thumb = container.querySelector(".segmented-thumb");
    const active = container.querySelector('[aria-selected="true"], [aria-pressed="true"]');
    if (!thumb || !active) return;
    thumb.style.width = `${active.offsetWidth}px`;
    thumb.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
  }

  return {
    syncAtmosphereColors,
    updateSegmentedThumb,
    hideTooltip
  };
}
