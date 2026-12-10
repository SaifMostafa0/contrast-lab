import { describe, expect, it } from "vitest";
import { rgbToOklch } from "../convert";
import { inSrgbGamut } from "../gamut";
import { parseHex } from "../hex";
import { STEPS, generateScale, nearestStep, targetLightness } from "../scale";

const lch = (s: string) => rgbToOklch(parseHex(s)!);

describe("tonal scale", () => {
  it("has the eleven 50-950 steps", () => {
    expect(generateScale(lch("#4c6ef5")).map((s) => s.step)).toEqual([...STEPS]);
  });

  it("target lightness is evenly spaced per 100 steps", () => {
    const hundreds = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
    const deltas = hundreds.slice(1).map((s, i) => targetLightness(hundreds[i]) - targetLightness(s));
    for (const d of deltas) expect(d).toBeCloseTo(deltas[0], 10);
    expect(targetLightness(50)).toBeCloseTo(0.98, 10);
    expect(targetLightness(950)).toBeCloseTo(0.22, 10);
  });

  it.each(["#4c6ef5", "#f08c00", "#2f9e44", "#e64980", "#868e96", "#000000", "#ffffff", "#00ffff"])(
    "%s: lightness decreases monotonically and every step is a valid sRGB hex",
    (input) => {
      const scale = generateScale(lch(input));
      for (let i = 1; i < scale.length; i++) {
        expect(scale[i].oklch.l).toBeLessThanOrEqual(scale[i - 1].oklch.l + 1e-9);
      }
      for (const s of scale) {
        expect(s.hex).toMatch(/^#[0-9a-f]{6}$/);
        expect(inSrgbGamut(s.oklch)).toBe(true);
      }
    },
  );

  it("places the exact brand colour at the step nearest its lightness", () => {
    const scale = generateScale(lch("#4c6ef5"));
    const base = scale.filter((s) => s.isBase);
    expect(base).toHaveLength(1);
    expect(base[0].hex).toBe("#4c6ef5");
    expect(base[0].step).toBe(nearestStep(lch("#4c6ef5").l));
  });

  it("keeps the brand hue across in-gamut steps", () => {
    const base = lch("#4c6ef5");
    for (const s of generateScale(base)) {
      if (s.clipped || s.oklch.c < 0.02) continue;
      const dh = Math.abs(((s.oklch.h - base.h + 540) % 360) - 180);
      expect(dh).toBeLessThan(2);
    }
  });

  it("a grey input yields a fully achromatic scale with no clipping", () => {
    for (const s of generateScale(lch("#777777"))) {
      expect(s.oklch.c).toBe(0);
      expect(s.clipped).toBe(false);
    }
  });

  it("flags steps whose chroma had to be reduced to fit sRGB", () => {
    const vivid = generateScale(lch("#00ffff"));
    expect(vivid.some((s) => s.clipped)).toBe(true);
    for (const s of vivid.filter((x) => x.clipped)) {
      expect(s.oklch.c).toBeLessThan(s.requestedChroma);
    }
  });
});
