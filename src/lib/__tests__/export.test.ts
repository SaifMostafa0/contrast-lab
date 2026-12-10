import { describe, expect, it } from "vitest";
import { gamutMap } from "../color/gamut";
import { toHex } from "../color/hex";
import { parseColor } from "../color/parse";
import { formatOklch, toCssVariables, toDesignTokens, toTailwindTheme } from "../export";
import { buildScales, defaultState } from "../palette";

const scales = buildScales(defaultState().colors);

describe("exports", () => {
  it("CSS variables cover every step of every colour", () => {
    const css = toCssVariables(scales);
    expect(css.startsWith(":root {")).toBe(true);
    expect(css.match(/--color-[a-z]+-\d+:/g)).toHaveLength(22);
    expect(css).toContain("--color-brand-50: oklch(");
  });

  it("Tailwind 4 output is an @theme block of --color-* variables", () => {
    const tw = toTailwindTheme(scales);
    expect(tw).toMatch(/^@import "tailwindcss";\n\n@theme \{\n/);
    expect(tw).toContain("  --color-accent-950: oklch(");
    expect(tw.trimEnd().endsWith("}")).toBe(true);
  });

  it("design tokens are valid JSON in DTCG shape", () => {
    const tokens = JSON.parse(toDesignTokens(scales));
    const token = tokens.color.brand["500"];
    expect(token.$type).toBe("color");
    expect(token.$value.colorSpace).toBe("oklch");
    expect(token.$value.components).toHaveLength(3);
    expect(token.$value.hex).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("every exported oklch() value renders as the same hex the app shows", () => {
    for (const scale of scales) {
      for (const s of scale.swatches) {
        const parsed = parseColor(formatOklch(s.oklch))!;
        const mapped = gamutMap(parsed.oklch);
        expect(toHex(mapped.rgb)).toBe(s.hex);
      }
    }
  });
});
