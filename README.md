# Contrast Lab

Build accessible colour palettes in OKLCH and check every text and background pairing against WCAG 2.2, with APCA alongside.

**Live demo: [contrast-lab-steel.vercel.app](https://contrast-lab-steel.vercel.app)** · [example shared palette](https://contrast-lab-steel.vercel.app/?c=brand:4c6ef5,accent:f08c00&pair=500.white)

![Contrast Lab: two tonal scales, the contrast matrix and the pair preview](docs/screenshot.png)

## Why

Most palette generators stop at nice-looking swatches, and most contrast checkers test one pair at a time. Design systems need both at once: a scale whose steps are evenly spaced in *perceived* lightness, plus a clear answer to "which steps can I put text on, and which can't I?". Contrast Lab does both, shows the result for every pairing at once, and suggests the smallest change that turns a failing pair into a passing one.

## Features

- **Any input syntax.** `#4c6ef5`, `rgb(76 110 245)`, `hsl(228 89% 63%)` or `oklch(0.6 0.2 265)`, or use the colour picker. Up to six colours.
- **Tonal scales in OKLCH.** Eleven steps (50 to 950) with equal OKLab lightness increments at the brand hue. Your exact colour is placed at the nearest step.
- **Gamut mapping you can see.** Steps whose chroma doesn't fit sRGB are mapped back with the CSS Color 4 algorithm and marked with a corner notch. Hover or a screen reader gives the requested and actual chroma.
- **Contrast matrix.** Every step of one scale as text against every step of another (plus white and black), with the WCAG 2.x ratio and grade in each cell.
- **Pair preview.** Click a cell, or press Enter on it, to see live text samples at that pairing, AA/AAA pass or fail for normal and large text, and APCA Lc labelled as the WCAG 3 draft method.
- **Fix it.** For a failing pair, the lab finds the smallest OKLCH lightness change to the text or the background that reaches 4.5:1, keeping hue. It also points to the nearest step in your scale that already passes.
- **Colour-vision simulation.** Protanopia, deuteranopia, tritanopia and achromatopsia for the swatches, matrix chips and preview.
- **Export.** CSS custom properties, a Tailwind CSS 4 `@theme` block, or [Design Tokens (DTCG)](https://github.com/design-tokens/community-group/blob/main/technical-reports/color/color-type.md) JSON with `oklch` values and hex fallbacks, each with a copy button.
- **Shareable state.** The palette, the matrix scales, the selected pair and the simulation all live in the query string, for example
  `/?c=brand:4c6ef5,accent:f08c00&pair=700.50`. A shared link is rendered on the server with that palette and gets its own title and social card.
- **Accessible by construction.** Fully keyboard-operable ARIA grid and tabs, visible focus, verdicts given as text not colour alone, responsive down to 360px, `prefers-color-scheme` and `prefers-reduced-motion` respected. A unit test checks the app's own UI colours with its own contrast code.

## The colour science

All colour maths is written from the specifications in dependency-free TypeScript under [`src/lib/color/`](src/lib/color).

| Module | What it does | Source |
| --- | --- | --- |
| `parse.ts` | Hex, `rgb()`, `hsl()`, `oklch()` per CSS Color 4 (alpha is accepted and ignored) | [CSS Color 4](https://www.w3.org/TR/css-color-4/) |
| `convert.ts` | sRGB ↔ linear sRGB ↔ OKLab ↔ OKLCH | [Björn Ottosson, *A perceptual color space for image processing*](https://bottosson.github.io/posts/oklab/) |
| `gamut.ts` | Chroma reduction by binary search with a ΔEOK just-noticeable-difference of 0.02, holding L and h | [CSS Color 4 gamut mapping](https://www.w3.org/TR/css-color-4/#css-gamut-mapping) |
| `contrast.ts` | Relative luminance and contrast ratio. Thresholds 4.5 / 3 (AA), 7 / 4.5 (AAA). Ratios are never rounded up. | [WCAG 2.2 contrast ratio](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio), [SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [SC 1.4.6](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html) |
| `apca.ts` | APCA 0.0.98G-4g lightness contrast (Lc), polarity-aware | [APCA / apca-w3](https://github.com/Myndex/apca-w3) |
| `cvd.ts` | Machado et al. 2009 severity-1.0 matrices in linear RGB; achromatopsia as luminance grey | [Machado, Oliveira & Fernandes 2009](https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html) |
| `scale.ts` | 50-950 scale: L from 0.98 to 0.22 in equal steps, chroma tapered at the ends, then gamut-mapped | (this project) |
| `fix.ts` | Scan and bisect OKLCH lightness in both directions; verify on the 8-bit result | (this project) |

The tests check against reference values:

- Ottosson's published XYZ → OKLab table, and sRGB primaries in OKLCH (red is `oklch(62.8% 0.2577 29.23)`), cross-checked against the culori library
- WCAG pairs everyone knows: `#777` on white is 4.48:1 (fails AA), `#767676` is 4.54:1 (passes), black on white is 21:1
- APCA outputs from the reference `apca-w3` implementation, e.g. `#888` on `#fff` is Lc 63.06 and `#fff` on `#888` is Lc −68.54
- Properties: hex → OKLCH → hex round-trips, gamut-mapped colours stay within one JND of the target hue and lightness, achromatopsia keeps the WCAG ratio unchanged, every exported `oklch()` value renders as the same hex the app shows

## Architecture

For a walkthrough of the colour maths, URL state and server rendering, and the trade-offs behind each, see [docs/DESIGN.md](docs/DESIGN.md).

```
src/
  app/
    page.tsx              Server Component. Shell is prerendered; the query is read inside
                          <Suspense> and decoded into the initial state (Cache Components).
                          generateMetadata titles shared links and points og:image at /og.
    og/route.tsx          Social card for a shared palette (same validating decoder)
    opengraph-image.tsx   Default social card
    globals.css           Tailwind 4 + light/dark UI tokens
  components/             Client components: ContrastLab (state + URL sync), ColorList,
                          ScaleStrip, ContrastMatrix (ARIA grid), PairDetail, ExportPanel
  lib/
    color/                Pure colour maths, 100% framework-free
    palette.ts            State model and query-string encode/decode
    export.ts             CSS / Tailwind @theme / DTCG token output
e2e/                      Playwright smoke test (runs against a production build)
```

State flows one way: the server decodes `searchParams` into a `LabState`, the client owns it from there and mirrors it back into the URL with `history.replaceState` (debounced, so dragging the colour picker doesn't flood history). There is no backend or database.

## Running it

Requires Node.js 22.12 or newer (Next.js itself needs 20.9; Vitest 5 needs 22.12).

```bash
npm install
npm run dev          # http://localhost:3000
```

Checks:

```bash
npm run lint         # ESLint (next/core-web-vitals + TypeScript)
npm run typecheck    # next typegen && tsc --noEmit (strict)
npm test             # Vitest unit tests for the colour maths, state, exports and UI tokens
npm run build        # production build

npx playwright install chromium
npm run test:e2e     # builds, starts on :3100, runs the smoke test
SCREENSHOT=1 npx playwright test screenshot   # refresh docs/screenshot.png
```

## Limitations

- **sRGB only.** Scales are mapped into sRGB, not Display P3, so very vivid brand colours lose some chroma in the light and dark steps (they are flagged).
- **APCA is a draft.** The Lc readout follows APCA 0.0.98G-4g and its coarse [Bronze Simple Mode](https://readtech.org/ARC/tests/bronze-simple-mode/) levels. It is not a conformance claim, and WCAG 3 may change it.
- **Text size is not modelled.** WCAG "large text" is 24px, or 18.66px bold. The matrix shows that grade but cannot know where you will use a pair.
- **Alpha is ignored.** The contrast of translucent colours depends on what is behind them, so `#rrggbbaa` and `/ alpha` are parsed but dropped.
- **Simulation is an approximation.** The Machado model describes typical dichromacy at full severity. Real colour vision varies, and anomalous trichromacy is milder.
- **The matrix sample chips are deliberately drawn in the pair's own colours,** failing pairs included. They are decorative and hidden from assistive technology; the numbers and verdicts beside them are in accessible UI colours.
- **The scale curve is opinionated.** Lightness runs linearly from 0.98 to 0.22 and chroma tapers by fixed factors. It is not tuned per hue the way hand-made palettes are.

## Licence

[MIT](LICENSE) © Saif Allah Mostafa
