import { deltaEOK, oklabToLinearSrgb, oklchToOklab, oklchToRgb, rgbToOklab, rgbToOklch } from "./convert";
import type { Oklch, Rgb } from "./types";

/*
 * Gamut mapping into sRGB, following the CSS Color 4 algorithm
 * https://www.w3.org/TR/css-color-4/#css-gamut-mapping
 *
 * Lightness and hue are held fixed; chroma is reduced by binary search until the colour, once
 * clipped, is within a just-noticeable difference (ΔEOK < 0.02) of the unclipped candidate.
 * This keeps perceived lightness exactly, which is what a tonal scale is built on.
 */

const JND = 0.02;
const EPSILON = 0.0001;
/** Tolerance for floating-point noise when testing whether linear channels are in [0, 1]. */
const GAMUT_TOLERANCE = 1e-6;

export interface GamutResult {
  /** Gamma-encoded sRGB, guaranteed within [0, 1]. */
  rgb: Rgb;
  /** OKLCH of the colour actually produced. */
  oklch: Oklch;
  /** True when the requested colour was outside sRGB and had to be changed. */
  clipped: boolean;
  /** Chroma that was requested before mapping. */
  requestedChroma: number;
}

export function inSrgbGamut(lch: Oklch): boolean {
  const lin = oklabToLinearSrgb(oklchToOklab(lch));
  return [lin.r, lin.g, lin.b].every((c) => c >= -GAMUT_TOLERANCE && c <= 1 + GAMUT_TOLERANCE);
}

function clip(rgb: Rgb): Rgb {
  const c = (n: number) => Math.min(1, Math.max(0, n));
  return { r: c(rgb.r), g: c(rgb.g), b: c(rgb.b) };
}

export function gamutMap(requested: Oklch): GamutResult {
  const base = { requestedChroma: requested.c };

  if (requested.l >= 1) {
    return { ...base, rgb: { r: 1, g: 1, b: 1 }, oklch: { l: 1, c: 0, h: 0 }, clipped: requested.c > EPSILON || requested.l > 1 };
  }
  if (requested.l <= 0) {
    return { ...base, rgb: { r: 0, g: 0, b: 0 }, oklch: { l: 0, c: 0, h: 0 }, clipped: requested.c > EPSILON || requested.l < 0 };
  }
  if (inSrgbGamut(requested)) {
    return { ...base, rgb: clip(oklchToRgb(requested)), oklch: requested, clipped: false };
  }

  let current: Oklch = { ...requested };
  let clipped = clip(oklchToRgb(current));
  let e = deltaEOK(rgbToOklab(clipped), oklchToOklab(current));
  if (e < JND) return { ...base, rgb: clipped, oklch: rgbToOklch(clipped), clipped: true };

  let min = 0;
  let max = requested.c;
  let minInGamut = true;
  while (max - min > EPSILON) {
    const chroma = (min + max) / 2;
    current = { ...current, c: chroma };
    if (minInGamut && inSrgbGamut(current)) {
      min = chroma;
      continue;
    }
    clipped = clip(oklchToRgb(current));
    e = deltaEOK(rgbToOklab(clipped), oklchToOklab(current));
    if (e < JND) {
      if (JND - e < EPSILON) break;
      minInGamut = false;
      min = chroma;
    } else {
      max = chroma;
    }
  }
  // If every probe below the boundary was in gamut, the best answer is the largest in-gamut chroma.
  if (minInGamut) clipped = clip(oklchToRgb({ ...current, c: min }));
  return { ...base, rgb: clipped, oklch: rgbToOklch(clipped), clipped: true };
}
