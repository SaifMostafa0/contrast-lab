import type { CvdType } from "@/lib/color/cvd";
import { simulateCvd } from "@/lib/color/cvd";
import { readableOn, simulatedHex } from "@/lib/lab";
import type { NamedScale } from "@/lib/palette";

export function ScaleStrip({ scale, cvd }: { scale: NamedScale; cvd: CvdType }) {
  const clippedCount = scale.swatches.filter((s) => s.clipped).length;
  const headingId = `scale-${scale.name}`;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 id={headingId} className="text-sm font-semibold">
          {scale.name}
        </h3>
        <span className="font-mono text-xs text-muted">{scale.hex}</span>
        {clippedCount > 0 ? (
          <span className="text-xs text-warn">
            <span aria-hidden="true">◢ </span>
            {clippedCount} {clippedCount === 1 ? "step" : "steps"} gamut-mapped into sRGB
          </span>
        ) : null}
      </div>
      <ol aria-labelledby={headingId} data-testid={`scale-${scale.name}`} className="grid grid-cols-11 gap-1 max-sm:grid-cols-6">
        {scale.swatches.map((s) => {
          const shown = cvd === "none" ? s.rgb : simulateCvd(s.rgb, cvd);
          const ink = readableOn(shown);
          const chromaNote = s.clipped
            ? `, chroma reduced from ${s.requestedChroma.toFixed(3)} to ${s.oklch.c.toFixed(3)} to fit sRGB`
            : "";
          return (
            <li
              key={s.step}
              className="relative flex aspect-[3/4] min-h-16 flex-col justify-between rounded-md p-1.5 font-mono text-[0.7rem] leading-tight sm:p-2"
              style={{ background: simulatedHex(s.rgb, cvd), color: ink }}
              title={`${scale.name}-${s.step} ${s.hex}, L ${(s.oklch.l * 100).toFixed(1)}%${chromaNote}`}
            >
              <span className="font-semibold">{s.step}</span>
              <span className="sr-only">
                {s.hex}, lightness {(s.oklch.l * 100).toFixed(1)} percent{chromaNote}
                {s.isBase ? ", your input colour" : ""}
              </span>
              <span aria-hidden="true" className="hidden truncate sm:block">
                {s.hex.slice(1)}
              </span>
              {s.isBase ? (
                <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-1.5 rounded-full" style={{ background: ink }} />
              ) : null}
              {s.clipped ? (
                // A corner notch (not colour alone) marks gamut-mapped steps.
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 size-0 border-b-[10px] border-l-[10px] border-l-transparent"
                  style={{ borderBottomColor: ink }}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
