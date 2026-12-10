import type { Rgb } from "./types";

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** Parse #rgb, #rgba, #rrggbb or #rrggbbaa (leading # optional). Alpha is ignored. */
export function parseHex(input: string): Rgb | null {
  const match = HEX_RE.exec(input.trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length <= 4) hex = [...hex].map((ch) => ch + ch).join("");
  return {
    r: parseInt(hex.slice(0, 2), 16) / 255,
    g: parseInt(hex.slice(2, 4), 16) / 255,
    b: parseInt(hex.slice(4, 6), 16) / 255,
  };
}

function channelToByte(c: number): number {
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
}

/** Format as lowercase #rrggbb. Channels are clamped to [0, 1]: gamut-map first if that matters. */
export function toHex(rgb: Rgb): string {
  return (
    "#" +
    [rgb.r, rgb.g, rgb.b]
      .map((c) => channelToByte(c).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Round each channel to the 8-bit value it will actually be displayed with. */
export function quantize(rgb: Rgb): Rgb {
  return {
    r: channelToByte(rgb.r) / 255,
    g: channelToByte(rgb.g) / 255,
    b: channelToByte(rgb.b) / 255,
  };
}
