import { renderPaletteImage } from "@/lib/og";
import { buildScales, decodeState } from "@/lib/palette";

/**
 * Social card for a shared palette: /og?c=brand:4c6ef5,accent:f08c00
 * Uses the same validating decoder as the page (max six colours, hex only), so arbitrary input
 * can only ever produce a palette image.
 */
export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = decodeState(searchParams);
  const response = renderPaletteImage(buildScales(state.colors));
  response.headers.set("Cache-Control", "public, max-age=86400, s-maxage=31536000, immutable");
  return response;
}
