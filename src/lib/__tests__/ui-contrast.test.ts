import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { contrastRatio, formatRatio } from "../color/contrast";
import { parseHex } from "../color/hex";

/*
 * The app's own UI must pass the checks it teaches. This reads the real token values from
 * globals.css (light block and prefers-color-scheme: dark block) and checks every pairing the UI
 * uses: text (SC 1.4.3, 4.5:1) and non-text boundaries such as focus rings (SC 1.4.11, 3:1).
 */

const css = readFileSync(fileURLToPath(new URL("../../app/globals.css", import.meta.url)), "utf8");

function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--ui-([a-z-]+):\s*(#[0-9a-f]{6});/gi)) out[m[1]] = m[2];
  return out;
}

const lightBlock = css.slice(css.indexOf(":root {"), css.indexOf("@media (prefers-color-scheme: dark)"));
const darkBlock = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"), css.indexOf("@theme"));

const themes = { light: tokens(lightBlock), dark: tokens(darkBlock) };

const TEXT = ["ink", "muted", "accent", "pass", "fail", "warn"];
const SURFACES = ["canvas", "surface", "sunken"];
const NON_TEXT = ["focus", "line-strong"];

describe.each(Object.entries(themes))("%s theme", (_, t) => {
  it("defines every token", () => {
    for (const name of [...TEXT, ...SURFACES, ...NON_TEXT, "accent-ink"]) expect(t[name], name).toBeDefined();
  });

  for (const fg of TEXT) {
    for (const bg of SURFACES) {
      it(`${fg} text on ${bg} meets 4.5:1`, () => {
        const ratio = contrastRatio(parseHex(t[fg])!, parseHex(t[bg])!);
        expect(ratio, `${t[fg]} on ${t[bg]} = ${formatRatio(ratio)}`).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("button text on the accent fill meets 4.5:1", () => {
    expect(contrastRatio(parseHex(t["accent-ink"])!, parseHex(t.accent)!)).toBeGreaterThanOrEqual(4.5);
  });

  for (const fg of NON_TEXT) {
    for (const bg of SURFACES) {
      it(`${fg} against ${bg} meets 3:1 for non-text contrast`, () => {
        expect(contrastRatio(parseHex(t[fg])!, parseHex(t[bg])!)).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
