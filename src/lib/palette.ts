import { isCvdType, type CvdType } from "./color/cvd";
import { parseHex, toHex } from "./color/hex";
import { STEPS, generateScale, type ScaleSwatch, type Step } from "./color/scale";
import { rgbToOklch } from "./color/convert";

/*
 * Palette state and its URL encoding. The whole lab state lives in the query string so a link
 * reproduces it exactly, and the server can render a shared link without any storage.
 *
 *   ?c=brand:4c6ef5,accent:f08c00   colours, name:hex, in order
 *   &text=brand                     scale used for the matrix rows (text colours)
 *   &bg=brand                       scale used for the matrix columns (backgrounds)
 *   &pair=700.50                    selected cell: text step . background key (a step, white or black)
 *   &cvd=deuteranopia               colour-vision simulation for the preview
 *
 * Decoding never throws: anything malformed falls back to defaults.
 */

export const MAX_COLORS = 6;
export const MAX_NAME_LENGTH = 24;

export interface PaletteColor {
  name: string;
  /** Canonical #rrggbb of the brand colour. */
  hex: string;
}

export type BgKey = Step | "white" | "black";
export const BG_KEYS: readonly BgKey[] = [...STEPS, "white", "black"];

export interface Pair {
  text: Step;
  bg: BgKey;
}

export interface LabState {
  colors: PaletteColor[];
  text: string;
  bg: string;
  pair: Pair | null;
  cvd: CvdType;
}

export const DEFAULT_COLORS: PaletteColor[] = [
  { name: "brand", hex: "#4c6ef5" },
  { name: "accent", hex: "#f08c00" },
];

export function defaultState(): LabState {
  return { colors: DEFAULT_COLORS.map((c) => ({ ...c })), text: "brand", bg: "brand", pair: null, cvd: "none" };
}

/** Lowercase, hyphenated, starts with a letter. Returns "" when nothing usable is left. */
export function sanitizeName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[^a-z]+/, "")
    .replace(/-+$/, "")
    .slice(0, MAX_NAME_LENGTH)
    .replace(/-+$/, "");
}

/** Make a name unique among `taken` by appending -2, -3, ... */
export function uniqueName(name: string, taken: readonly string[]): string {
  const base = name || "color";
  if (!taken.includes(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base.slice(0, MAX_NAME_LENGTH - String(i).length - 1)}-${i}`;
    if (!taken.includes(candidate)) return candidate;
  }
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseStep(raw: string): Step | null {
  const n = Number(raw);
  return (STEPS as readonly number[]).includes(n) ? (n as Step) : null;
}

function parseBgKey(raw: string): BgKey | null {
  if (raw === "white" || raw === "black") return raw;
  return parseStep(raw);
}

export function decodeColors(raw: string | undefined): PaletteColor[] {
  if (!raw) return [];
  const colors: PaletteColor[] = [];
  for (const entry of raw.slice(0, 400).split(",")) {
    if (colors.length >= MAX_COLORS) break;
    const [maybeName, maybeHex] = entry.includes(":") ? entry.split(":", 2) : ["", entry];
    const rgb = parseHex(maybeHex ?? "");
    if (!rgb || !/^[0-9a-f]{6}$/i.test(maybeHex.replace(/^#/, ""))) continue;
    const name = uniqueName(
      sanitizeName(maybeName) || `color-${colors.length + 1}`,
      colors.map((c) => c.name),
    );
    colors.push({ name, hex: toHex(rgb) });
  }
  return colors;
}

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export function decodeState(params: SearchParamsRecord | URLSearchParams): LabState {
  const get = (key: string) =>
    params instanceof URLSearchParams ? (params.get(key) ?? undefined) : first(params[key]);

  const fallback = defaultState();
  const colors = decodeColors(get("c"));
  const state: LabState = colors.length > 0 ? { ...fallback, colors } : fallback;
  const names = state.colors.map((c) => c.name);

  const text = get("text");
  state.text = text && names.includes(text) ? text : names[0];
  const bg = get("bg");
  state.bg = bg && names.includes(bg) ? bg : state.text;

  const pair = get("pair");
  if (pair) {
    const [t, b] = pair.split(".", 2);
    const textStep = parseStep(t ?? "");
    const bgKey = parseBgKey(b ?? "");
    if (textStep !== null && bgKey !== null) state.pair = { text: textStep, bg: bgKey };
  }

  const cvd = get("cvd");
  if (isCvdType(cvd)) state.cvd = cvd;
  return state;
}

export function encodeState(state: LabState): string {
  const params = new URLSearchParams();
  params.set("c", state.colors.map((c) => `${c.name}:${c.hex.replace("#", "")}`).join(","));
  if (state.text !== state.colors[0]?.name) params.set("text", state.text);
  if (state.bg !== state.text) params.set("bg", state.bg);
  if (state.pair) params.set("pair", `${state.pair.text}.${state.pair.bg}`);
  if (state.cvd !== "none") params.set("cvd", state.cvd);
  // Commas and colons are legal in a query string; keeping them readable makes links legible.
  return params.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
}

export interface NamedScale {
  name: string;
  hex: string;
  swatches: ScaleSwatch[];
}

export function buildScales(colors: readonly PaletteColor[]): NamedScale[] {
  return colors.map((c) => {
    const rgb = parseHex(c.hex) ?? { r: 0, g: 0, b: 0 };
    return { name: c.name, hex: c.hex, swatches: generateScale(rgbToOklch(rgb)) };
  });
}
