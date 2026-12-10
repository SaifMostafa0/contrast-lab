import { contrastRatio } from "./contrast";
import { rgbToOklch } from "./convert";
import { gamutMap } from "./gamut";
import { quantize, toHex } from "./hex";
import type { Oklch, Rgb } from "./types";

/*
 * "Fix it": find the smallest change in OKLCH lightness to one colour of a pair that makes the
 * pair reach a target WCAG ratio, keeping that colour's hue and as much chroma as sRGB allows.
 *
 * Both directions (lighter and darker) are searched and the one needing the smaller ΔL wins.
 * The candidate is quantised to 8-bit before checking, so the suggested hex really passes.
 */

export interface FixSuggestion {
  hex: string;
  rgb: Rgb;
  oklch: Oklch;
  ratio: number;
  /** Signed change in OKLab lightness from the original colour. */
  deltaL: number;
  direction: "lighter" | "darker";
}

const SCAN_STEP = 0.005;

function candidate(original: Oklch, l: number) {
  const mapped = gamutMap({ ...original, l: Math.min(1, Math.max(0, l)) });
  const rgb = quantize(mapped.rgb);
  return { rgb, hex: toHex(rgb) };
}

function searchDirection(original: Oklch, fixed: Rgb, target: number, dir: 1 | -1): FixSuggestion | null {
  const passes = (l: number) => contrastRatio(candidate(original, l).rgb, fixed) >= target;

  // Coarse scan to the first passing lightness, then bisect between the last failure and it.
  let fail = original.l;
  let pass: number | null = null;
  for (let l = original.l + dir * SCAN_STEP; dir > 0 ? l <= 1 + 1e-9 : l >= -1e-9; l += dir * SCAN_STEP) {
    if (passes(l)) {
      pass = l;
      break;
    }
    fail = l;
  }
  if (pass === null) {
    const edge = dir > 0 ? 1 : 0;
    if (!passes(edge)) return null;
    pass = edge;
  }
  let best: number = pass;
  for (let i = 0; i < 20; i++) {
    const mid = (fail + best) / 2;
    if (passes(mid)) best = mid;
    else fail = mid;
  }

  const { rgb, hex } = candidate(original, best);
  const oklch = rgbToOklch(rgb);
  return {
    hex,
    rgb,
    oklch,
    ratio: contrastRatio(rgb, fixed),
    deltaL: oklch.l - original.l,
    direction: dir > 0 ? "lighter" : "darker",
  };
}

/**
 * Suggest the nearest lightness adjustment of `adjust` so that it reaches `target` against `fixed`.
 * Returns null when the pair already passes or when no lightness of that hue can pass.
 */
export function suggestLightnessFix(adjust: Rgb, fixed: Rgb, target = 4.5): FixSuggestion | null {
  if (contrastRatio(adjust, fixed) >= target) return null;
  const original = rgbToOklch(adjust);
  const options = [searchDirection(original, fixed, target, 1), searchDirection(original, fixed, target, -1)].filter(
    (s): s is FixSuggestion => s !== null,
  );
  if (options.length === 0) return null;
  options.sort((a, b) => Math.abs(a.deltaL) - Math.abs(b.deltaL));
  return options[0];
}
