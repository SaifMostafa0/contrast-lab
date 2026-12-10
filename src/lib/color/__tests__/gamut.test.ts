import { describe, expect, it } from "vitest";
import { deltaEOK, oklchToOklab, rgbToOklab, rgbToOklch } from "../convert";
import { gamutMap, inSrgbGamut } from "../gamut";
import { parseHex } from "../hex";

const inUnit = (n: number) => n >= 0 && n <= 1;

describe("gamutMap", () => {
  it("leaves in-gamut colours untouched", () => {
    const lch = rgbToOklch(parseHex("#4c6ef5")!);
    const out = gamutMap(lch);
    expect(out.clipped).toBe(false);
    expect(out.oklch).toEqual(lch);
  });

  it("sRGB primaries are in gamut", () => {
    for (const h of ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"]) {
      expect(inSrgbGamut(rgbToOklch(parseHex(h)!))).toBe(true);
    }
  });

  it.each([
    { l: 0.7, c: 0.4, h: 150 },
    { l: 0.9, c: 0.3, h: 260 },
    { l: 0.3, c: 0.35, h: 30 },
    { l: 0.95, c: 0.2, h: 330 },
  ])("maps oklch(%o) into sRGB, keeping lightness and hue", (requested) => {
    expect(inSrgbGamut(requested)).toBe(false);
    const out = gamutMap(requested);
    expect(out.clipped).toBe(true);
    expect(out.requestedChroma).toBe(requested.c);
    expect([out.rgb.r, out.rgb.g, out.rgb.b].every(inUnit)).toBe(true);
    expect(out.oklch.c).toBeLessThan(requested.c);
    // The CSS algorithm holds L and h while reducing chroma, then clips: the final colour must be
    // within one JND (ΔEOK 0.02) of the same-chroma colour at the requested lightness and hue.
    const ideal = oklchToOklab({ l: requested.l, c: out.oklch.c, h: requested.h });
    expect(deltaEOK(rgbToOklab(out.rgb), ideal)).toBeLessThan(0.02);
  });

  it("maps L >= 1 to white and L <= 0 to black", () => {
    expect(gamutMap({ l: 1.2, c: 0.1, h: 0 }).rgb).toEqual({ r: 1, g: 1, b: 1 });
    expect(gamutMap({ l: -0.1, c: 0.1, h: 0 }).rgb).toEqual({ r: 0, g: 0, b: 0 });
  });

  it("produces a colour close to the gamut boundary, not an over-desaturated one", () => {
    const out = gamutMap({ l: 0.7, c: 0.4, h: 150 });
    // A slightly more chromatic version should already be out of gamut.
    expect(inSrgbGamut({ ...out.oklch, c: out.oklch.c + 0.01 })).toBe(false);
  });
});
