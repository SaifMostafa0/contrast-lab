import { contrastRatio } from "./color/contrast";
import { simulateCvd, type CvdType } from "./color/cvd";
import { toHex } from "./color/hex";
import type { ScaleSwatch } from "./color/scale";
import type { Rgb } from "./color/types";
import type { BgKey, NamedScale } from "./palette";

/* Small view-model helpers shared by the client components. Pure, so they are easy to test. */

export const WHITE: Rgb = { r: 1, g: 1, b: 1 };
export const BLACK: Rgb = { r: 0, g: 0, b: 0 };

/** Black or white, whichever contrasts more. Either choice is always at least 4.58:1. */
export function readableOn(bg: Rgb): "#000000" | "#ffffff" {
  return contrastRatio(BLACK, bg) >= contrastRatio(WHITE, bg) ? "#000000" : "#ffffff";
}

export interface ResolvedColor {
  label: string;
  rgb: Rgb;
  hex: string;
}

export function swatchColor(scale: NamedScale, swatch: ScaleSwatch): ResolvedColor {
  return { label: `${scale.name}-${swatch.step}`, rgb: swatch.rgb, hex: swatch.hex };
}

export function resolveBg(scale: NamedScale, key: BgKey): ResolvedColor {
  if (key === "white") return { label: "white", rgb: WHITE, hex: "#ffffff" };
  if (key === "black") return { label: "black", rgb: BLACK, hex: "#000000" };
  const swatch = scale.swatches.find((s) => s.step === key) ?? scale.swatches[0];
  return swatchColor(scale, swatch);
}

/** How a colour looks under the chosen vision simulation, as a CSS hex value. */
export function simulatedHex(rgb: Rgb, cvd: CvdType): string {
  return cvd === "none" ? toHex(rgb) : toHex(simulateCvd(rgb, cvd));
}
