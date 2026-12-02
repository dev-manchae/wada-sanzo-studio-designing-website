/**
 * Presentation Layer: WCAG 2.1 AA/AAA Contrast Matrix + Color-Blindness View.
 */
import { contrastRatio, rgbToHex, simulateColorBlindness, wcagGrade } from "../domain/colorMath.mjs";

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderContrastMatrix(combo, cvdMode = "normal") {
  const displayColors =
    cvdMode === "normal"
      ? combo.colors
      : combo.colors.map((c) => {
          const rgb = simulateColorBlindness(c.rgb, cvdMode);
          return { ...c, rgb, hex: rgbToHex(rgb) };
        });

  const pairs = [];
  for (let i = 0; i < displayColors.length; i++) {
    for (let j = i + 1; j < displayColors.length; j++) {
      const a = displayColors[i];
      const b = displayColors[j];
      const ratio = contrastRatio(a.rgb, b.rgb);
      const grade = wcagGrade(ratio);
      pairs.push({ a, b, ratio: ratio.toFixed(2), grade });
    }
  }
  pairs.sort((x, y) => Number(y.ratio) - Number(x.ratio));

  return pairs
    .map(({ a, b, ratio, grade }) => {
      const badgeClass = grade.passAA
        ? "grade-pass"
        : grade.passAALarge
          ? "grade-warn"
          : "grade-fail";
      return `
        <div class="contrast-pair" style="background:${esc(a.hex)}; color:${esc(b.hex)};">
          <div class="contrast-sample">
            <span>Aa · ${ratio}:1</span>
            <span class="grade-pill ${badgeClass}">${esc(grade.level)}</span>
          </div>
          <span style="font-size:0.68rem; opacity:0.9; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${esc(b.name)} on ${esc(a.name)}
          </span>
        </div>
      `;
    })
    .join("");
}
