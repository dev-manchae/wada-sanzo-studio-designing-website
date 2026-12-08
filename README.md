# Wada Sanzo Studio (*Haishoku Sōkan* · 配色総鑑)

> **Quick Download (Windows Standalone App):** [**Download `WadaSanzoStudio.exe` (365 KB — Zero Install, Runs Offline)**](./WadaSanzoStudio.exe?raw=1)  
> *Or run as a website locally (`npm start` → `http://127.0.0.1:4321`) or via GitHub Pages (`.github/workflows/pages.yml`).*

An interactive **website, PWA, and Windows desktop application** built around Sanzo Wada's classic *A Dictionary of Color Combinations* (1933–1934)—all **159 traditional pigments** and **348 harmonious combinations**—designed for **web & UI design, graphic design, branding, packaging, fashion, and interior color planning**.

Built using every layer of your `fullstack-architect` customization bundle (UI/UX Design Engineering, Creative Motion Lab, Code Quality & TDD, Data Structures & Perceptual Math, MVC Clean Architecture, and OWASP Security).

---

## Ways to Run

1. **100% Standalone Portable Windows App (`.exe`)**:
   Double-click **`WadaSanzoStudio.exe`** from **any folder** (you can even copy it straight to your Desktop — all 19 UI/CSS/JS files, the full 159-color dataset, and a hardened localhost HTTP server are compiled directly inside the 205 KB executable, with zero dependency on `server.mjs` or Node.js!). It binds to a consistent local port (`127.0.0.1:43210`) so your saved favorites and project boards persist across launches, and cleanly shuts down when you close the app window.
2. **Web Browser Mode (Dev / Editing)**:
   Run `npm start` (or `node server.mjs`, or double-click `Launch-Wada-Sanzo-Studio.bat`) and open `http://127.0.0.1:4321`. After editing files in `public/`, run `npm run build:exe` to re-bundle a fresh standalone `WadaSanzoStudio.exe`.
3. **Run Automated Tests**:
   ```bash
   npm test
   ```

---

## Features

- **Complete Authentic Catalog**: Browse all **348 combinations** (120 2-color, 120 3-color, 108 4-color) and **159 pigments** across 6 color families with O(1) indexed filtering (search, size, swatch family, warmth, mood, WCAG AA+ filter, book/contrast sort, and "Surprise Me").
- **5-Discipline Live Design Studio**: Preview *any* combination live across:
  1. **Web & UI** (hero, cards, CTA hierarchy, semantic tokens)
  2. **Branding & Packaging** (isometric rigid box, embossed seal, letterpress business card, woven hangtag)
  3. **Fashion & Textile** (editorial layered kimono/coat silhouette + woven geometric kasuri swatch)
  4. **Interior Planning** (architectural room elevation with 60-30-10 wall/sofa/accent proportion bar)
  5. **Graphic / Editorial Poster** (modernist Japanese-Swiss exhibition poster with *hanko* stamp)
  - Click **Swap Roles** to cycle 60-30-10 surface/secondary/accent/detail assignments across every color permutation.
- **Perceptual Color & Photo Matcher (CIEDE2000)**: Pick any brand/paint HEX or drop an inspiration photo (100% local in-browser canvas quantization) to find the perceptually closest Wada Sanzo pigments and historical palettes.
- **WCAG 2.1 Contrast Matrix & Color-Blindness Simulator**: Real-time AA / AA-Large / AAA scores for every pair + live Protanopia, Deuteranopia, and Tritanopia simulation.
- **Professional Exports**: Copy or download **CSS Custom Properties**, **Tailwind CSS v4 `@theme`**, **SCSS**, **W3C Design Tokens JSON**, **Print & Interior CMYK Spec Sheet**, **Vector `.svg` Palette Card** (ready for Figma/Illustrator), and genuine **Binary Adobe Swatch Exchange (`.ase`)** files for Photoshop/Illustrator/InDesign.
- **Project Boards & Notes**: Star favorites, organize palettes into named client/room boards, attach notes, and backup/restore your workspace JSON.
- **Creative Motion Controls**: Dynamic palette-reactive **Pigment Aurora** or **Spotlight Dot-Grid** backgrounds, toggleable **Washi Grain**, **Washi Light / Ink Dark** themes, and a live **Reduce Motion** toggle.

---

## Architecture (`MVC + Pure Domain`)

```text
wada-sanzo-studio/
├── WadaSanzoStudio.exe          # Compiled native Windows desktop app launcher
├── server.mjs                   # Hardened 127.0.0.1 server (strict CSP, path-traversal defense)
├── data/wada-sanzo-colors.json  # Authentic 159 colors & 348 combinations (MIT dataset)
├── public/src/
│   ├── domain/                  # Pure color math (CIEDE2000, OKLCH, WCAG, CVD) & O(1) catalog index
│   ├── services/                # Search/matcher, multi-format + binary .ASE exporter, image k-means, storage
│   ├── views/                   # 5-discipline live mockups, WCAG matrix, studio views, motion controller
│   └── controllers/             # Thin MVC orchestrator & URL hash sync
└── tests/                       # Node built-in unit & security test suites
```
