import { renderPaletteImage, OG_SIZE } from "@/lib/og";
import { buildScales, defaultState } from "@/lib/palette";

export const alt = "Contrast Lab: tonal colour scales generated in OKLCH";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Default social card, drawn from the default palette. Shared links use /og?… instead. */
export default function OpengraphImage() {
  return renderPaletteImage(buildScales(defaultState().colors));
}
