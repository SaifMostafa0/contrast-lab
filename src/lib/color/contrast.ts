import { srgbChannelToLinear } from "./convert";
import type { Rgb } from "./types";

/*
 * WCAG 2.x contrast ratio.
 * Relative luminance: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
 * Contrast ratio:     https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
 * Thresholds:         SC 1.4.3 Contrast (Minimum, AA) and SC 1.4.6 Contrast (Enhanced, AAA)
 *
 * WCAG says the ratio must not be rounded up before comparing, so 4.499:1 fails 4.5:1.
 */

export function relativeLuminance(rgb: Rgb): number {
  return (
    0.2126 * srgbChannelToLinear(rgb.r) +
    0.7152 * srgbChannelToLinear(rgb.g) +
    0.0722 * srgbChannelToLinear(rgb.b)
  );
}

/** Ratio in [1, 21]. Symmetric: order of the arguments does not matter. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export const WCAG_THRESHOLDS = {
  aaNormal: 4.5,
  aaLarge: 3,
  aaaNormal: 7,
  aaaLarge: 4.5,
} as const;

export type WcagCheck = keyof typeof WCAG_THRESHOLDS;

export interface WcagResult {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
}

export function evaluateWcag(ratio: number): WcagResult {
  return {
    ratio,
    aaNormal: ratio >= WCAG_THRESHOLDS.aaNormal,
    aaLarge: ratio >= WCAG_THRESHOLDS.aaLarge,
    aaaNormal: ratio >= WCAG_THRESHOLDS.aaaNormal,
    aaaLarge: ratio >= WCAG_THRESHOLDS.aaaLarge,
  };
}

/** The highest level a pair reaches, for compact display in the matrix. */
export type WcagGrade = "AAA" | "AA" | "AA Large" | "Fail";

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= WCAG_THRESHOLDS.aaaNormal) return "AAA";
  if (ratio >= WCAG_THRESHOLDS.aaNormal) return "AA";
  if (ratio >= WCAG_THRESHOLDS.aaLarge) return "AA Large";
  return "Fail";
}

/** Truncate (never round up) for display, matching WCAG's "don't round" guidance. */
export function formatRatio(ratio: number, digits = 2): string {
  const f = 10 ** digits;
  return (Math.floor(ratio * f) / f).toFixed(digits);
}
