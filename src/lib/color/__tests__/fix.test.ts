import { describe, expect, it } from "vitest";
import { contrastRatio } from "../contrast";
import { rgbToOklch } from "../convert";
import { suggestLightnessFix } from "../fix";
import { parseHex } from "../hex";

const hex = (s: string) => parseHex(s)!;

describe("suggestLightnessFix", () => {
  it("nudges #777 on white just past 4.5:1 by darkening it", () => {
    const fix = suggestLightnessFix(hex("#777777"), hex("#ffffff"))!;
    expect(fix).not.toBeNull();
    expect(fix.direction).toBe("darker");
    expect(fix.ratio).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(hex(fix.hex), hex("#ffffff"))).toBeGreaterThanOrEqual(4.5);
    // #767676 is the well-known nearest passing grey.
    expect(fix.hex).toBe("#767676");
    expect(Math.abs(fix.deltaL)).toBeLessThan(0.01);
  });

  it("keeps the hue of a chromatic colour within a few degrees (gamut mapping may nudge it)", () => {
    const orange = hex("#f08c00");
    const fix = suggestLightnessFix(orange, hex("#ffffff"))!;
    expect(fix.ratio).toBeGreaterThanOrEqual(4.5);
    const dh = Math.abs(((fix.oklch.h - rgbToOklch(orange).h + 540) % 360) - 180);
    expect(dh).toBeLessThan(8);
  });

  it("goes lighter when that is the shorter way", () => {
    const fix = suggestLightnessFix(hex("#5c5c5c"), hex("#222222"))!;
    expect(fix.direction).toBe("lighter");
    expect(fix.ratio).toBeGreaterThanOrEqual(4.5);
  });

  it("supports other targets, e.g. AAA 7:1", () => {
    const fix = suggestLightnessFix(hex("#4c6ef5"), hex("#ffffff"), 7)!;
    expect(fix.ratio).toBeGreaterThanOrEqual(7);
  });

  it("returns null when the pair already passes", () => {
    expect(suggestLightnessFix(hex("#000"), hex("#fff"))).toBeNull();
  });

  it("returns null when no lightness can reach the target", () => {
    // Against mid grey, even pure black or white tops out around 5.3:1.
    expect(suggestLightnessFix(hex("#777777"), hex("#808080"), 7)).toBeNull();
  });
});
