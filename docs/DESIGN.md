# Contrast Lab: design notes

How the color math and the app fit together, why each piece is built the way it is, and
what that costs. For features and setup, see the [README](../README.md).

## Layout

```
src/lib/color/   pure color science, no React: parse, convert, gamut, scale,
                 contrast (WCAG 2), apca, cvd, fix, hex
src/lib/palette.ts   app state <-> URL query string
src/lib/export.ts    CSS variables, Tailwind 4 @theme, design-token JSON
src/app/page.tsx     Server Component: reads the query, renders the first view
src/components/      client components: color list, matrix, pair detail, export
```

All the color math is plain functions over plain objects (`{ r, g, b }`, `{ l, c, h }`).
It's tested against published reference values (182 Vitest tests), so the UI can trust it.

## 1. Color spaces (`convert.ts`)

The pipeline used everywhere:

```
sRGB (gamma) ⇄ linear sRGB ⇄ LMS ⇄ OKLab ⇄ OKLCH
```

- **sRGB transfer:** the real piecewise curve from IEC 61966-2-1 (linear segment below
  0.04045, then a 2.4 power), not a plain 2.2 gamma. That difference changes contrast
  ratios in the second decimal place, which is exactly where pass/fail lines sit.
- **Sign-preserving:** the transfer functions use `sign(c) · f(|c|)`. Colors outside the
  sRGB gamut produce negative or >1 linear values, and those have to round-trip
  unchanged so the gamut mapper can detect them.
- **OKLab:** Björn Ottosson's matrices (2021 revision). `cbrt` between the two matrices
  is the step that makes the space perceptually uniform.
- **OKLCH:** the polar form of OKLab. Below a chroma of 1e-4 the hue is undefined (a gray
  has no hue), so it's reported as 0 and never used.

**Why OKLCH and not HSL:** HSL lightness isn't perceptual. A yellow and a blue at
`hsl(… 50%)` look nothing alike in brightness. In OKLCH, equal L means roughly equal
perceived lightness, which is what makes a consistent tonal scale possible.

## 2. Gamut mapping (`gamut.ts`)

Many OKLCH colors can't be shown on an sRGB screen (for example, a very saturated light
blue). This implements the **CSS Color 4 gamut-mapping algorithm**:

1. If the color is already in gamut, return it.
2. Otherwise, hold **lightness and hue fixed** and binary-search **chroma** downward.
3. At each probe, clip the color to [0, 1] and measure ΔEOK (distance in OKLab) between the
   clipped and unclipped versions. Once that distance is below a just-noticeable difference
   (0.02), the clipped color is accepted: it's "close enough" and keeps more vividness than
   a strictly in-gamut answer would.

Lightness is kept exactly because the whole scale is built on lightness steps. The
`clipped` flag and `requestedChroma` are returned so the UI can show *that* a step was
adjusted, and by how much.

**Trade-off:** naive per-channel clipping is one line, but it shifts hue and lightness
(clipped blues turn purple). The binary search costs about 14 iterations per color, which
is nothing for 11 steps × 6 colors.

## 3. Tonal scale (`scale.ts`)

- 11 steps (50 … 950). Each step's **target lightness lies on a straight line** from
  L = 0.98 to L = 0.22, so every 100-step is the same perceptual distance (ΔL ≈ 0.084).
- **Hue** is fixed to the brand color's hue.
- **Chroma** is the brand color's chroma times a taper (0.18 at step 50, 1.0 at 500 and
  600, 0.55 at 950). sRGB can't hold much chroma near white or black, and without a taper
  nearly every end step would be clipped.
- **The brand color itself replaces the step whose target lightness is nearest to it**, so
  your exact input always appears in the scale (`isBase`).
- Each swatch is quantized to 8-bit before anything is measured, so contrast figures are
  for the hex you'll actually ship, not an unrounded float.

**Trade-offs:**
- A linear lightness ramp and a fixed taper are simple and predictable, but not tuned per
  hue. Yellows and oranges are naturally light and high-chroma, so many of their steps are
  flagged as gamut-mapped. Tools like Radix and Tailwind hand-tune each hue; this tool
  favors a rule you can explain in one sentence.
- Snapping the brand color into the scale can make its neighbors look slightly uneven when
  the brand color's lightness falls between two targets.

## 4. WCAG 2 contrast (`contrast.ts`)

```
L = 0.2126·R + 0.7152·G + 0.0722·B          (linear channels)
ratio = (L_lighter + 0.05) / (L_darker + 0.05)   ∈ [1, 21]
```

- Thresholds: AA 4.5 (normal text) / 3.0 (large), AAA 7.0 / 4.5.
- **Never round up.** WCAG says a ratio of 4.499 fails 4.5. The display truncates
  (`floor`) rather than rounds, so the UI never shows "4.50 ✓" for a failing pair.
- Verified against known pairs: `#777` on white = 4.48 (fails) and `#767676` = 4.54
  (passes, the classic "lightest accessible gray").

## 5. APCA (`apca.ts`)

APCA (version 0.0.98G-4g) is the contrast method being considered for WCAG 3. It's shown as
a **secondary readout labeled as a draft**, because WCAG 2 is still what audits and laws
reference.

How it differs from WCAG 2, and why that's worth showing:
- **Polarity matters.** Dark-on-light and light-on-dark use different exponents, so
  `apcaContrast(text, bg)` isn't symmetric. The sign tells you which way round it is.
- It uses a simple 2.4 power curve and a soft clamp near black. WCAG 2 is known to
  overrate contrast between dark colors, and APCA corrects for that.
- The guidance shows only the four Bronze-level thresholds (Lc 90/75/60/45) that could be
  confirmed against the published APCA material. Full APCA conformance depends on font
  size and weight, which this tool doesn't model.

## 6. Color-vision simulation (`cvd.ts`)

- Protanopia, deuteranopia and tritanopia use the severity-1.0 matrices from **Machado,
  Oliveira and Fernandes (2009)**, applied in *linear* RGB. Applying them to gamma-encoded
  values is a common bug that makes the simulation too dark.
- Achromatopsia shows each color's relative luminance as gray. That keeps WCAG luminance
  unchanged, so the contrast ratio in that mode matches the normal one. This is the point
  to teach: contrast is about luminance, not hue.

**Trade-off:** Machado is a dichromacy model (full loss of one cone type). Anomalous
trichromacy (partial loss, which is more common) would need severity interpolation, which
isn't implemented.

## 7. "Fix it" (`fix.ts`)

For a failing pair, find the **smallest lightness change** to one color that reaches the
target ratio, keeping its hue and as much chroma as the gamut allows.

1. Search both directions (lighter and darker). Contrast against a fixed color isn't
   monotonic around it, so each direction is searched separately.
2. Each direction does a coarse scan (ΔL steps of 0.005) to the first passing lightness, then
   20 rounds of bisection between the last failure and that pass.
3. Every candidate is **gamut-mapped and quantized to 8-bit before checking**, so the
   suggested hex really passes (rounding can drop 4.50 to 4.49).
4. Return whichever direction needs the smaller |ΔL|, or `null` if no lightness of that hue
   can pass.

**Trade-off:** changing only lightness keeps the brand's hue recognizable, but sometimes a
small chroma reduction would be a less visible fix. A 2D search would find it, but it's
harder to explain to the user.

## 8. Color parsing (`parse.ts`)

A small CSS Color 4 parser for `#rgb/#rrggbb`, `rgb()`, `hsl()` and `oklch()`, in both
modern space-separated and legacy comma syntax, with percentages and `deg` units. It returns
`null` rather than throwing. Everything converts to sRGB so the rest of the app has one input
type.

## 9. State in the URL (`palette.ts`, `page.tsx`, `ContrastLab.tsx`)

```
?c=brand:4c6ef5,accent:f08c00&text=brand&bg=brand&pair=700.50&cvd=deuteranopia
```

- **The URL is the whole state.** No database and no localStorage: a link reproduces the
  exact view, including the selected pair and simulation.
- `decodeState` never throws. It validates names (lowercase, hyphenated, capped length) and
  hex values, keeps at most 6 colors, and falls back field by field. A malformed link
  degrades to defaults, never to an error page.
- **Server-rendered shared links:** `page.tsx` is a Server Component. It awaits `searchParams`
  (a Promise in Next.js 15+), decodes the state and passes it to the client component as
  `initialState`, so a shared link arrives as fully-rendered HTML. The query-reading part
  sits inside `<Suspense>` so the static shell can still be prerendered.
- `generateMetadata` gives a shared link a title like "ink, sun palette · Contrast Lab",
  and an `/og` route draws that palette as the social preview image.
- **Client → URL:** a debounced effect calls `history.replaceState`, not `router.push`:
  - `replaceState` doesn't add a history entry per color-picker drag frame, so Back still
    leaves the page.
  - It doesn't trigger a Next.js navigation or server round-trip; the client already has
    the state.

**Trade-off:** URLs get long with six colors, and there's no "saved palettes" list. Both
are accepted in exchange for zero backend and links that always work.

## 10. Exports (`export.ts`)

- CSS custom properties (`--brand-500: #…;`).
- Tailwind CSS 4 `@theme { --color-brand-500: … }`. Tailwind 4 is configured in CSS, so this
  pastes straight into a stylesheet.
- Design-token JSON following the W3C Design Tokens Community Group format (`$type: "color"`).

## 11. Accessibility of the tool itself

- The matrix is an ARIA `grid` with a **roving tabindex**: one cell is in the tab order;
  arrow keys move, Home/End jump within a row, Ctrl+Home/End to the corners. That means one
  Tab stop instead of 143.
- Selection is announced, focus rings are visible (including on the native color picker),
  and the layout works at 360px with no horizontal page scroll.
- **The app's own UI colors are checked by a unit test using its own contrast function**,
  so the tool can't quietly fail the standard it teaches.

## Known limitations

- Lightness curve and chroma taper are global, not tuned per hue.
- APCA guidance covers four levels only; font size and weight aren't modeled.
- Color-vision simulation covers full dichromacy, not partial (anomalous) forms.
- Running the tests needs Node 22.12+ (Vitest 5); the app itself runs on Node 20.9+.
