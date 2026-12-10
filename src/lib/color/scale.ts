import { ACHROMATIC_EPSILON, rgbToOklch } from "./convert";
import { gamutMap } from "./gamut";
import { quantize, toHex } from "./hex";
import type { Oklch, Rgb } from "./types";

/*
 * Tonal scale generation in OKLCH.
 *
 * Every step gets a target OKLab lightness on a straight line from L = 0.98 (step 50) to
 * L = 0.22 (step 950), so each 100-step is the same perceptual distance (ΔL = 0.0844).
 * Hue is held at the brand colour's hue. Chroma follows the brand colour, tapered toward the
 * light and dark ends where sRGB cannot hold much chroma anyway; anything still out of gamut is
 * mapped back with the CSS Color 4 algorithm and flagged.
 *
 * The step whose target lightness is closest to the brand colour is replaced by the brand
 * colour itself, so the exact input always appears in the scale.
 */

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type Step = (typeof STEPS)[number];

export const L_LIGHTEST = 0.98;
export const L_DARKEST = 0.22;

export function targetLightness(step: Step): number {
  const t = (step - 50) / 900;
  return L_LIGHTEST + (L_DARKEST - L_LIGHTEST) * t;
}

/** Chroma multiplier by step: full in the middle, reduced toward the paper-white and ink-dark ends. */
const CHROMA_TAPER: Record<Step, number> = {
  50: 0.18,
  100: 0.35,
  200: 0.6,
  300: 0.82,
  400: 0.95,
  500: 1,
  600: 1,
  700: 0.92,
  800: 0.8,
  900: 0.66,
  950: 0.55,
};

export interface ScaleSwatch {
  step: Step;
  hex: string;
  /** The 8-bit colour actually rendered. */
  rgb: Rgb;
  /** OKLCH of the rendered (quantised) colour. */
  oklch: Oklch;
  /** Chroma that was asked for before gamut mapping. */
  requestedChroma: number;
  /** True when gamut mapping had to reduce chroma for this step. */
  clipped: boolean;
  /** True for the step that holds the exact brand colour. */
  isBase: boolean;
}

export function nearestStep(l: number): Step {
  let best: Step = STEPS[0];
  for (const step of STEPS) {
    if (Math.abs(targetLightness(step) - l) < Math.abs(targetLightness(best) - l)) best = step;
  }
  return best;
}

export function generateScale(base: Oklch): ScaleSwatch[] {
  const achromatic = base.c < ACHROMATIC_EPSILON;
  const baseMapped = gamutMap(base);
  const baseStep = nearestStep(baseMapped.oklch.l);

  return STEPS.map((step) => {
    const isBase = step === baseStep;
    const mapped = isBase
      ? baseMapped
      : gamutMap({
          l: targetLightness(step),
          c: achromatic ? 0 : base.c * CHROMA_TAPER[step],
          h: achromatic ? 0 : base.h,
        });
    const rgb = quantize(mapped.rgb);
    return {
      step,
      hex: toHex(rgb),
      rgb,
      oklch: rgbToOklch(rgb),
      requestedChroma: mapped.requestedChroma,
      clipped: mapped.clipped,
      isBase,
    };
  });
}
