/**
 * Creative Motion Lab Controller:
 * - rAF-throttled pointer tracker for spotlight grid & card radial glows
 * - Dynamic palette-to-CSS atmosphere variable sync
 * - Sliding segmented nav indicator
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
      // Only update cards near the viewport to keep pointer move O(visible)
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
    updateSegmentedThumb
  };
}
