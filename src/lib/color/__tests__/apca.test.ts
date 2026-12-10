import { describe, expect, it } from "vitest";
import { apcaContrast, apcaGuidance } from "../apca";
import { parseHex } from "../hex";

const hex = (s: string) => parseHex(s)!;

describe("APCA 0.0.98G-4g", () => {
  // Expected values produced by the reference implementation, the apca-w3 npm package
  // (https://github.com/Myndex/apca-w3): APCAcontrast(sRGBtoY(text), sRGBtoY(background)).
  it.each([
    ["#888", "#fff", 63.056469930209424],
    ["#fff", "#888", -68.54146436644962],
    ["#000", "#aaa", 58.146262578561334],
    ["#aaa", "#000", -56.24113336839742],
    ["#123", "#def", 91.66830811481631],
    ["#def", "#123", -93.06770049484275],
  ])("text %s on %s is Lc %f", (text, bg, expected) => {
    expect(apcaContrast(hex(text), hex(bg))).toBeCloseTo(expected, 6);
  });

  it("is polarity-aware (not symmetric like WCAG 2)", () => {
    const a = apcaContrast(hex("#000"), hex("#fff"));
    const b = apcaContrast(hex("#fff"), hex("#000"));
    expect(a).toBeGreaterThan(0);
    expect(b).toBeLessThan(0);
    expect(Math.abs(a)).not.toBeCloseTo(Math.abs(b), 1);
  });

  it("returns 0 for identical or near-identical colours", () => {
    expect(apcaContrast(hex("#4c6ef5"), hex("#4c6ef5"))).toBe(0);
    expect(apcaContrast(hex("#808080"), hex("#818181"))).toBe(0);
  });

  it("gives coarse guidance by |Lc|", () => {
    expect(apcaGuidance(-95)).toMatch(/body text/);
    expect(apcaGuidance(50)).toMatch(/large text/);
    expect(apcaGuidance(5)).toMatch(/Below the Bronze minimum/);
  });
});
