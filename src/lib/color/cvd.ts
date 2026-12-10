import { linearToSrgb, multiply, srgbToLinear } from "./convert";
import type { Rgb } from "./types";

/*
 * Colour-vision deficiency simulation.
 *
 * Protanopia, deuteranopia and tritanopia use the severity-1.0 matrices from
 * Machado, Oliveira & Fernandes, "A Physiologically-based Model for Simulation of Color Vision
 * Deficiency", IEEE TVCG 15(6), 2009.
 * https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
 * The matrices are applied to linear-light RGB.
 *
 * Achromatopsia (rod monochromacy) is modelled as the colour's relative luminance shown as grey,
 * which keeps WCAG luminance, and therefore the WCAG ratio, unchanged.
 */

export type CvdType = "none" | "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia";

export const CVD_TYPES: readonly CvdType[] = ["none", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"];

export const CVD_LABELS: Record<CvdType, string> = {
  none: "Typical vision",
  protanopia: "Protanopia (no red cones)",
  deuteranopia: "Deuteranopia (no green cones)",
  tritanopia: "Tritanopia (no blue cones)",
  achromatopsia: "Achromatopsia (no colour)",
};

type Mat3 = Parameters<typeof multiply>[0];

export const MACHADO_MATRICES: Record<"protanopia" | "deuteranopia" | "tritanopia", Mat3> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function simulateCvd(rgb: Rgb, type: CvdType): Rgb {
  if (type === "none") return rgb;
  const lin = srgbToLinear(rgb);
  let out: [number, number, number];
  if (type === "achromatopsia") {
    const y = 0.2126 * lin.r + 0.7152 * lin.g + 0.0722 * lin.b;
    out = [y, y, y];
  } else {
    out = multiply(MACHADO_MATRICES[type], [lin.r, lin.g, lin.b]);
  }
  const back = linearToSrgb({ r: clamp01(out[0]), g: clamp01(out[1]), b: clamp01(out[2]) });
  return { r: clamp01(back.r), g: clamp01(back.g), b: clamp01(back.b) };
}

export function isCvdType(value: unknown): value is CvdType {
  return typeof value === "string" && (CVD_TYPES as readonly string[]).includes(value);
}
