import { describe, expect, it } from "vitest";
import { contrastRatio, evaluateWcag, formatRatio, relativeLuminance, wcagGrade } from "../contrast";
import { parseHex } from "../hex";

const hex = (s: string) => parseHex(s)!;

describe("WCAG 2.x relative luminance and contrast ratio", () => {
  it("white is luminance 1, black is 0", () => {
    expect(relativeLuminance(hex("#fff"))).toBeCloseTo(1, 10);
    expect(relativeLuminance(hex("#000"))).toBe(0);
  });

  it("black on white is 21:1", () => {
    expect(contrastRatio(hex("#000"), hex("#fff"))).toBeCloseTo(21, 10);
  });

  it("#777 on white is ≈ 4.48:1 and fails AA for normal text", () => {
    const ratio = contrastRatio(hex("#777777"), hex("#ffffff"));
    expect(ratio).toBeCloseTo(4.478, 3);
    expect(evaluateWcag(ratio)).toMatchObject({ aaNormal: false, aaLarge: true, aaaNormal: false, aaaLarge: false });
  });

  it("#767676 on white is the lightest grey that passes AA (≈ 4.54:1)", () => {
    const ratio = contrastRatio(hex("#767676"), hex("#ffffff"));
    expect(ratio).toBeCloseTo(4.54, 2);
    expect(evaluateWcag(ratio).aaNormal).toBe(true);
  });

  it("pure red on white is ≈ 4.00:1", () => {
    expect(contrastRatio(hex("#ff0000"), hex("#ffffff"))).toBeCloseTo(3.998, 3);
  });

  it("is symmetric", () => {
    expect(contrastRatio(hex("#4c6ef5"), hex("#fff3bf"))).toBe(contrastRatio(hex("#fff3bf"), hex("#4c6ef5")));
  });

  it("identical colours are 1:1", () => {
    expect(contrastRatio(hex("#4c6ef5"), hex("#4c6ef5"))).toBe(1);
  });
});

describe("grading and display", () => {
  it.each([
    [21, "AAA"],
    [7, "AAA"],
    [6.99, "AA"],
    [4.5, "AA"],
    [4.49, "AA Large"],
    [3, "AA Large"],
    [2.99, "Fail"],
  ] as const)("%f:1 grades %s", (ratio, grade) => {
    expect(wcagGrade(ratio)).toBe(grade);
  });

  it("truncates rather than rounds, so a failing ratio never displays as passing", () => {
    expect(formatRatio(4.4999)).toBe("4.49");
    expect(formatRatio(4.478089)).toBe("4.47");
    expect(formatRatio(21)).toBe("21.00");
  });
});
