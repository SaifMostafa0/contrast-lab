import type { Oklab, Oklch, Rgb, Xyz } from "./types";

/*
 * Colour-space conversions.
 *
 * sRGB transfer function: IEC 61966-2-1 (the piecewise curve, not a plain 2.2 gamma).
 * OKLab matrices: Björn Ottosson, "A perceptual color space for image processing"
 * https://bottosson.github.io/posts/oklab/ (matrices as updated 2021-01-25).
 */

type Mat3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

export function multiply(m: Mat3, v: readonly [number, number, number]): [number, number, number] {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

/** Decode one gamma-encoded sRGB channel to linear light. Sign-preserving so out-of-gamut values round-trip. */
export function srgbChannelToLinear(c: number): number {
  const abs = Math.abs(c);
  const out = abs <= 0.04045 ? abs / 12.92 : ((abs + 0.055) / 1.055) ** 2.4;
  return Math.sign(c) * out;
}

/** Encode one linear-light channel to gamma-encoded sRGB. Sign-preserving. */
export function linearChannelToSrgb(c: number): number {
  const abs = Math.abs(c);
  const out = abs <= 0.0031308 ? abs * 12.92 : 1.055 * abs ** (1 / 2.4) - 0.055;
  return Math.sign(c) * out;
}

export function srgbToLinear(rgb: Rgb): Rgb {
  return {
    r: srgbChannelToLinear(rgb.r),
    g: srgbChannelToLinear(rgb.g),
    b: srgbChannelToLinear(rgb.b),
  };
}

export function linearToSrgb(rgb: Rgb): Rgb {
  return {
    r: linearChannelToSrgb(rgb.r),
    g: linearChannelToSrgb(rgb.g),
    b: linearChannelToSrgb(rgb.b),
  };
}

// Linear sRGB -> LMS, combined matrix from Ottosson's reference code.
const LINEAR_SRGB_TO_LMS: Mat3 = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];

// Non-linear LMS -> OKLab (Ottosson's M2).
const LMS_TO_OKLAB: Mat3 = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];

const OKLAB_TO_LMS: Mat3 = [
  [1, 0.3963377774, 0.2158037573],
  [1, -0.1055613458, -0.0638541728],
  [1, -0.0894841775, -1.291485548],
];

const LMS_TO_LINEAR_SRGB: Mat3 = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];

// XYZ (D65) -> LMS, Ottosson's M1. Used to check against the published XYZ/OKLab table.
const XYZ_TO_LMS: Mat3 = [
  [0.8189330101, 0.3618667424, -0.1288597137],
  [0.0329845436, 0.9293118715, 0.0361456387],
  [0.0482003018, 0.2643662691, 0.633851707],
];

export function linearSrgbToOklab(rgb: Rgb): Oklab {
  const lms = multiply(LINEAR_SRGB_TO_LMS, [rgb.r, rgb.g, rgb.b]);
  const [l, a, b] = multiply(LMS_TO_OKLAB, [Math.cbrt(lms[0]), Math.cbrt(lms[1]), Math.cbrt(lms[2])]);
  return { l, a, b };
}

export function oklabToLinearSrgb(lab: Oklab): Rgb {
  const [l_, m_, s_] = multiply(OKLAB_TO_LMS, [lab.l, lab.a, lab.b]);
  const [r, g, b] = multiply(LMS_TO_LINEAR_SRGB, [l_ ** 3, m_ ** 3, s_ ** 3]);
  return { r, g, b };
}

export function xyzToOklab(xyz: Xyz): Oklab {
  const lms = multiply(XYZ_TO_LMS, [xyz.x, xyz.y, xyz.z]);
  const [l, a, b] = multiply(LMS_TO_OKLAB, [Math.cbrt(lms[0]), Math.cbrt(lms[1]), Math.cbrt(lms[2])]);
  return { l, a, b };
}

/** Below this chroma a colour is treated as achromatic and its hue is reported as 0. */
export const ACHROMATIC_EPSILON = 1e-4;

export function oklabToOklch(lab: Oklab): Oklch {
  const c = Math.hypot(lab.a, lab.b);
  if (c < ACHROMATIC_EPSILON) return { l: lab.l, c: 0, h: 0 };
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: lab.l, c, h };
}

export function oklchToOklab(lch: Oklch): Oklab {
  const rad = (lch.h * Math.PI) / 180;
  return { l: lch.l, a: lch.c * Math.cos(rad), b: lch.c * Math.sin(rad) };
}

export function rgbToOklab(rgb: Rgb): Oklab {
  return linearSrgbToOklab(srgbToLinear(rgb));
}

export function rgbToOklch(rgb: Rgb): Oklch {
  return oklabToOklch(rgbToOklab(rgb));
}

/** Unclamped: the result may lie outside [0, 1] when the OKLCH colour is outside sRGB. */
export function oklchToRgb(lch: Oklch): Rgb {
  return linearToSrgb(oklabToLinearSrgb(oklchToOklab(lch)));
}

/** Euclidean distance in OKLab (ΔEOK), as used by CSS Color 4 gamut mapping. */
export function deltaEOK(a: Oklab, b: Oklab): number {
  return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b);
}
