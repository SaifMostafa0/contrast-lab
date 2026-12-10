import { ImageResponse } from "next/og";
import { readableOn } from "./lab";
import type { NamedScale } from "./palette";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Draws a palette as a social card. Shared by the default `opengraph-image` and the `/og` route
 * that shared links point to. Satori supports flexbox only, so every container is display: flex.
 */
export function renderPaletteImage(scales: NamedScale[]): ImageResponse {
  const rows = scales.slice(0, 6);
  const rowHeight = rows.length <= 2 ? 150 : rows.length <= 4 ? 86 : 58;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f4f3ef",
          color: "#1a1b1f",
          padding: "56px 64px",
          fontSize: 28,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 700, letterSpacing: -1.5 }}>Contrast Lab</div>
          <div style={{ display: "flex", fontSize: 24, color: "#56585f" }}>OKLCH scales · WCAG 2.2 · APCA</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {rows.map((scale) => (
            <div key={scale.name} style={{ display: "flex", alignItems: "stretch", gap: 6, height: rowHeight }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  width: 150,
                  fontSize: rows.length > 4 ? 20 : 26,
                  fontWeight: 600,
                  overflow: "hidden",
                }}
              >
                {scale.name}
              </div>
              {scale.swatches.map((s) => (
                <div
                  key={s.step}
                  style={{
                    display: "flex",
                    flex: 1,
                    alignItems: "flex-end",
                    padding: 8,
                    borderRadius: 8,
                    background: s.hex,
                    color: readableOn(s.rgb),
                    fontSize: rows.length > 4 ? 14 : 18,
                  }}
                >
                  {s.step}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
