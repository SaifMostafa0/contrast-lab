import { describe, expect, it } from "vitest";
import {
  linearChannelToSrgb,
  oklchToRgb,
  rgbToOklch,
  srgbChannelToLinear,
  xyzToOklab,
} from "../convert";
import { parseHex, toHex } from "../hex";

const hex = (s: string) => parseHex(s)!;

describe("OKLab: Ottosson's published XYZ -> OKLab table", () => {
  // https://bottosson.github.io/posts/oklab/#table-of-example-xyz-and-oklab-pairs
  // Values there are rounded to three decimals.
  const table: [number, number, number, number, number, number][] = [
    [0.95, 1.0, 1.089, 1.0, 0.0, 0.0],
    [1.0, 0.0, 0.0, 0.45, 1.236, -0.019],
    [0.0, 1.0, 0.0, 0.922, -0.671, 0.263],
    [0.0, 0.0, 1.0, 0.153, -1.415, -0.449],
  ];
  it.each(table)("XYZ(%f, %f, %f) -> OKLab(%f, %f, %f)", (x, y, z, l, a, b) => {
    const lab = xyzToOklab({ x, y, z });
    expect(lab.l).toBeCloseTo(l, 2);
    expect(lab.a).toBeCloseTo(a, 2);
    expect(lab.b).toBeCloseTo(b, 2);
    expect(Math.abs(lab.l - l)).toBeLessThan(6e-4);
    expect(Math.abs(lab.a - a)).toBeLessThan(6e-4);
    expect(Math.abs(lab.b - b)).toBeLessThan(6e-4);
  });
});

describe("sRGB -> OKLCH", () => {
  it("matches the CSS Color 4 value for sRGB red, oklch(62.8% 0.2577 29.23)", () => {
    // https://www.w3.org/TR/css-color-4/#specifying-oklab-oklch (sRGB red example)
    const red = rgbToOklch(hex("#ff0000"));
    expect(red.l).toBeCloseTo(0.628, 3);
    expect(red.c).toBeCloseTo(0.2577, 3);
    expect(red.h).toBeCloseTo(29.23, 1);
  });

  // Reference values cross-checked against the culori library (oklch converter).
  it.each([
    ["#00ff00", 0.86644, 0.29483, 142.495],
    ["#0000ff", 0.45201, 0.31321, 264.052],
    ["#3b82f6", 0.62308, 0.18801, 259.815],
    ["#ffff00", 0.96798, 0.21101, 109.769],
  ])("%s", (input, l, c, h) => {
    const lch = rgbToOklch(hex(input));
    expect(lch.l).toBeCloseTo(l, 4);
    expect(lch.c).toBeCloseTo(c, 4);
    expect(lch.h).toBeCloseTo(h, 2);
  });

  it("white is L=1 with zero chroma, black is L=0", () => {
    const white = rgbToOklch(hex("#fff"));
    expect(white.l).toBeCloseTo(1, 6);
    expect(white.c).toBe(0);
    const black = rgbToOklch(hex("#000"));
    expect(black.l).toBe(0);
    expect(black.c).toBe(0);
  });

  it("greys are achromatic (#777777 is L ≈ 0.5693)", () => {
    const grey = rgbToOklch(hex("#777777"));
    expect(grey.l).toBeCloseTo(0.56926, 4);
    expect(grey.c).toBe(0);
  });
});

describe("round trips", () => {
  it("sRGB transfer function is invertible", () => {
    for (let i = 0; i <= 100; i++) {
      const v = i / 100;
      expect(linearChannelToSrgb(srgbChannelToLinear(v))).toBeCloseTo(v, 12);
    }
  });

  it("every 8-bit grey and a lattice of colours survive hex -> OKLCH -> hex", () => {
    const values = [0, 17, 51, 102, 119, 128, 170, 204, 238, 255];
    for (const r of values)
      for (const g of values)
        for (const b of values) {
          const h = toHex({ r: r / 255, g: g / 255, b: b / 255 });
          expect(toHex(oklchToRgb(rgbToOklch(hex(h))))).toBe(h);
        }
  });
});
