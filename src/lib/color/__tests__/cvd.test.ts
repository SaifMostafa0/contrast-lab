import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "../contrast";
import { rgbToOklab } from "../convert";
import { MACHADO_MATRICES, simulateCvd } from "../cvd";
import { parseHex, toHex } from "../hex";
import type { Rgb } from "../types";

const hex = (s: string) => parseHex(s)!;

describe("colour-vision deficiency simulation", () => {
  it("Machado matrices preserve white (each row sums to 1)", () => {
    for (const m of Object.values(MACHADO_MATRICES)) {
      for (const row of m) expect(row[0] + row[1] + row[2]).toBeCloseTo(1, 5);
    }
  });

  it.each(["protanopia", "deuteranopia", "tritanopia", "achromatopsia"] as const)(
    "%s keeps black and white",
    (type) => {
      expect(toHex(simulateCvd(hex("#000"), type))).toBe("#000000");
      expect(toHex(simulateCvd(hex("#fff"), type))).toBe("#ffffff");
    },
  );

  it("typical vision is the identity", () => {
    const c = hex("#4c6ef5");
    expect(simulateCvd(c, "none")).toBe(c);
  });

  it("achromatopsia renders grey with unchanged luminance, so WCAG contrast is unchanged", () => {
    for (const h of ["#4c6ef5", "#f08c00", "#2f9e44", "#e03131"]) {
      const sim = simulateCvd(hex(h), "achromatopsia");
      expect(sim.r).toBeCloseTo(sim.g, 10);
      expect(sim.g).toBeCloseTo(sim.b, 10);
      expect(relativeLuminance(sim)).toBeCloseTo(relativeLuminance(hex(h)), 6);
    }
    expect(contrastRatio(simulateCvd(hex("#e03131"), "achromatopsia"), hex("#fff"))).toBeCloseTo(
      contrastRatio(hex("#e03131"), hex("#fff")),
      6,
    );
  });

  // OKLab's a axis is the red-green opponent channel, b the blue-yellow one.
  const red = hex("#d03030");
  const green = hex("#30a030");
  const da = (x: Rgb, y: Rgb) => Math.abs(rgbToOklab(x).a - rgbToOklab(y).a);
  const db = (x: Rgb, y: Rgb) => Math.abs(rgbToOklab(x).b - rgbToOklab(y).b);

  it.each(["protanopia", "deuteranopia"] as const)("%s collapses the red-green axis", (type) => {
    expect(da(simulateCvd(red, type), simulateCvd(green, type))).toBeLessThan(0.1 * da(red, green));
  });

  it("tritanopia keeps red-green but collapses blue vs teal on the blue-yellow axis", () => {
    expect(da(simulateCvd(red, "tritanopia"), simulateCvd(green, "tritanopia"))).toBeGreaterThan(0.8 * da(red, green));
    const blue = hex("#3060d0");
    const teal = hex("#30a0a0");
    expect(db(simulateCvd(blue, "tritanopia"), simulateCvd(teal, "tritanopia"))).toBeLessThan(0.3 * db(blue, teal));
  });
});
