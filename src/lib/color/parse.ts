import { oklchToRgb, rgbToOklch } from "./convert";
import { parseHex } from "./hex";
import type { Oklch, Rgb } from "./types";

/*
 * A small parser for the colour syntaxes Contrast Lab accepts, following CSS Color 4:
 *   #rgb #rgba #rrggbb #rrggbbaa (the # is optional)
 *   rgb()/rgba()  - legacy comma syntax or modern space syntax, numbers 0-255 or percentages
 *   hsl()/hsla()  - hue with deg/grad/rad/turn or a bare number, saturation/lightness as % (or bare numbers)
 *   oklch()       - L as % or 0-1, C as a number or % (100% = 0.4), hue as above
 * Alpha is accepted and ignored: contrast of translucent colours depends on what is behind them.
 * `none` is accepted for any component and treated as 0.
 * https://www.w3.org/TR/css-color-4/
 */

export type ColorSyntax = "hex" | "rgb" | "hsl" | "oklch";

export interface ParsedColor {
  syntax: ColorSyntax;
  /** The colour in OKLCH. For oklch() input this may lie outside sRGB. */
  oklch: Oklch;
  /** Exact sRGB for hex/rgb()/hsl() input, avoiding a lossy OKLCH round trip. Absent for oklch(). */
  rgb?: Rgb;
}

const FN_RE = /^(rgba?|hsla?|oklch)\(\s*(.*?)\s*\)$/i;
const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

interface Token {
  value: number;
  unit: "" | "%" | "deg" | "grad" | "rad" | "turn";
}

function parseToken(raw: string): Token | null {
  const s = raw.trim().toLowerCase();
  if (s === "none") return { value: 0, unit: "" };
  const unitMatch = /(%|deg|grad|rad|turn)$/.exec(s);
  const unit = (unitMatch?.[1] ?? "") as Token["unit"];
  const num = unit ? s.slice(0, -unit.length) : s;
  if (!NUMBER_RE.test(num)) return null;
  const value = Number(num);
  return Number.isFinite(value) ? { value, unit } : null;
}

/** Split the inside of a colour function into its three components, dropping any alpha. */
function splitArgs(body: string): string[] | null {
  let main = body;
  const slash = body.indexOf("/");
  if (slash !== -1) main = body.slice(0, slash);
  const parts = main.includes(",")
    ? main.split(",").map((p) => p.trim())
    : main.split(/\s+/).filter(Boolean);
  // Legacy comma syntax may carry alpha as a fourth comma-separated value.
  if (slash === -1 && main.includes(",") && parts.length === 4) parts.pop();
  if (parts.length !== 3 || parts.some((p) => p === "")) return null;
  return parts;
}

function hueToDegrees(t: Token): number | null {
  let deg: number;
  switch (t.unit) {
    case "":
    case "deg":
      deg = t.value;
      break;
    case "grad":
      deg = t.value * 0.9;
      break;
    case "rad":
      deg = (t.value * 180) / Math.PI;
      break;
    case "turn":
      deg = t.value * 360;
      break;
    default:
      return null;
  }
  return ((deg % 360) + 360) % 360;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function parseRgb(args: string[]): Rgb | null {
  const tokens = args.map(parseToken);
  if (tokens.some((t) => t === null)) return null;
  const channels = (tokens as Token[]).map((t) => {
    if (t.unit === "%") return clamp01(t.value / 100);
    if (t.unit === "") return clamp01(t.value / 255);
    return Number.NaN;
  });
  if (channels.some(Number.isNaN)) return null;
  return { r: channels[0], g: channels[1], b: channels[2] };
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
  // CSS Color 4 reference algorithm, s and l in [0, 1].
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return { r: f(0), g: f(8), b: f(4) };
}

function parseHsl(args: string[]): Rgb | null {
  const [hT, sT, lT] = args.map(parseToken);
  if (!hT || !sT || !lT) return null;
  const h = hueToDegrees(hT);
  if (h === null) return null;
  if ((sT.unit !== "%" && sT.unit !== "") || (lT.unit !== "%" && lT.unit !== "")) return null;
  return hslToRgb(h, clamp01(sT.value / 100), clamp01(lT.value / 100));
}

function parseOklch(args: string[]): Oklch | null {
  const [lT, cT, hT] = args.map(parseToken);
  if (!lT || !cT || !hT) return null;
  let l: number;
  if (lT.unit === "%") l = lT.value / 100;
  else if (lT.unit === "") l = lT.value;
  else return null;
  let c: number;
  if (cT.unit === "%") c = (cT.value / 100) * 0.4;
  else if (cT.unit === "") c = cT.value;
  else return null;
  const h = hueToDegrees(hT);
  if (h === null) return null;
  return { l: clamp01(l), c: Math.max(0, c), h };
}

/** Parse any supported colour string. Returns null when the input is not a colour we understand. */
export function parseColor(input: string): ParsedColor | null {
  const s = input.trim();
  if (!s || s.length > 120) return null;

  const hex = parseHex(s);
  if (hex) return { syntax: "hex", oklch: rgbToOklch(hex), rgb: hex };

  const fn = FN_RE.exec(s);
  if (!fn) return null;
  const name = fn[1].toLowerCase();
  const args = splitArgs(fn[2]);
  if (!args) return null;

  if (name.startsWith("rgb")) {
    const rgb = parseRgb(args);
    return rgb && { syntax: "rgb", oklch: rgbToOklch(rgb), rgb };
  }
  if (name.startsWith("hsl")) {
    const rgb = parseHsl(args);
    return rgb && { syntax: "hsl", oklch: rgbToOklch(rgb), rgb };
  }
  const lch = parseOklch(args);
  return lch && { syntax: "oklch", oklch: lch };
}

/** Convenience for tests and callers that want sRGB directly (unclamped). */
export function parseToRgb(input: string): Rgb | null {
  const parsed = parseColor(input);
  if (!parsed) return null;
  return parsed.rgb ?? oklchToRgb(parsed.oklch);
}
