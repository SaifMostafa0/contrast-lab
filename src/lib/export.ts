import type { Oklch } from "./color/types";
import type { NamedScale } from "./palette";

/*
 * Export formats. All values come from the quantised 8-bit colours the app displays, so the hex
 * and oklch() forms describe the same colour and every exported value is inside sRGB.
 */

const round = (n: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function formatOklch(lch: Oklch): string {
  const l = round(lch.l * 100, 2);
  const c = round(lch.c, 4);
  const h = c === 0 ? 0 : round(lch.h, 2);
  return `oklch(${l}% ${c} ${h})`;
}

export function toCssVariables(scales: readonly NamedScale[]): string {
  const lines = [":root {"];
  for (const scale of scales) {
    for (const s of scale.swatches) {
      lines.push(`  --color-${scale.name}-${s.step}: ${formatOklch(s.oklch)}; /* ${s.hex} */`);
    }
  }
  lines.push("}");
  return lines.join("\n") + "\n";
}

/** Tailwind CSS v4 theme variables: `--color-*` in `@theme` generates bg-*, text-*, border-* utilities. */
export function toTailwindTheme(scales: readonly NamedScale[]): string {
  const lines = ['@import "tailwindcss";', "", "@theme {"];
  scales.forEach((scale, i) => {
    if (i > 0) lines.push("");
    for (const s of scale.swatches) {
      lines.push(`  --color-${scale.name}-${s.step}: ${formatOklch(s.oklch)};`);
    }
  });
  lines.push("}");
  return lines.join("\n") + "\n";
}

/**
 * Design Tokens Community Group format, with the structured colour value from the DTCG Color Module:
 * colorSpace "oklch", components [L 0-1, C, H], plus a hex fallback.
 * https://github.com/design-tokens/community-group/blob/main/technical-reports/color/color-type.md
 */
export function toDesignTokens(scales: readonly NamedScale[]): string {
  const color: Record<string, Record<string, unknown>> = {};
  for (const scale of scales) {
    const group: Record<string, unknown> = {};
    for (const s of scale.swatches) {
      group[String(s.step)] = {
        $type: "color",
        $value: {
          colorSpace: "oklch",
          components: [round(s.oklch.l, 4), round(s.oklch.c, 4), s.oklch.c === 0 ? 0 : round(s.oklch.h, 2)],
          hex: s.hex,
        },
      };
    }
    color[scale.name] = group;
  }
  return JSON.stringify({ color }, null, 2) + "\n";
}

export type ExportFormat = "css" | "tailwind" | "json";

export const EXPORT_FORMATS: { id: ExportFormat; label: string; filename: string }[] = [
  { id: "css", label: "CSS variables", filename: "palette.css" },
  { id: "tailwind", label: "Tailwind 4 @theme", filename: "theme.css" },
  { id: "json", label: "Design tokens (JSON)", filename: "tokens.json" },
];

export function exportPalette(format: ExportFormat, scales: readonly NamedScale[]): string {
  switch (format) {
    case "css":
      return toCssVariables(scales);
    case "tailwind":
      return toTailwindTheme(scales);
    case "json":
      return toDesignTokens(scales);
  }
}
