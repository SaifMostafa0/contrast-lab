/** Gamma-encoded sRGB, each channel nominally in [0, 1]. May fall outside that range before gamut mapping. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** OKLab: L in [0, 1], a/b roughly in [-0.4, 0.4]. */
export interface Oklab {
  l: number;
  a: number;
  b: number;
}

/** OKLCH: L in [0, 1], C >= 0, H in degrees [0, 360). Hue is meaningless when C is ~0. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** CIE XYZ, D65 white, Y of white = 1. */
export interface Xyz {
  x: number;
  y: number;
  z: number;
}
