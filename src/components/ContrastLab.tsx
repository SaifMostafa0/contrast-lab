"use client";

import { useEffect, useMemo, useState } from "react";
import { CVD_LABELS, CVD_TYPES, type CvdType } from "@/lib/color/cvd";
import { buildScales, encodeState, type LabState, type Pair } from "@/lib/palette";
import { ColorList } from "./ColorList";
import { ContrastMatrix } from "./ContrastMatrix";
import { ExportPanel } from "./ExportPanel";
import { PairDetail } from "./PairDetail";
import { ScaleStrip } from "./ScaleStrip";
import { Section } from "./Section";

const URL_SYNC_DELAY_MS = 200;

export function ContrastLab({ initialState }: { initialState: LabState }) {
  const [state, setState] = useState<LabState>(initialState);
  const scales = useMemo(() => buildScales(state.colors), [state.colors]);
  const query = useMemo(() => encodeState(state), [state]);

  // Mirror state into the URL so the current view is always a shareable link.
  // replaceState (not push) keeps the back button useful while dragging a colour picker.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (window.location.search.slice(1) !== query) {
        window.history.replaceState(window.history.state, "", `${window.location.pathname}?${query}`);
      }
    }, URL_SYNC_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [query]);

  const textScale = scales.find((s) => s.name === state.text) ?? scales[0];
  const bgScale = scales.find((s) => s.name === state.bg) ?? textScale;

  const update = (patch: Partial<LabState>) => setState((s) => ({ ...s, ...patch }));
  const selectPair = (pair: Pair) => update({ pair });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(17rem,20rem)_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-6 lg:sticky lg:top-6">
        <ColorList state={state} onChange={setState} />

        <Section title="View" headingId="view-heading">
          <div className="grid gap-4">
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Text colours (matrix rows)</span>
              <select
                className="h-10 rounded-md border border-line-strong bg-surface px-2"
                value={textScale.name}
                onChange={(e) => update({ text: e.target.value })}
              >
                {scales.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Backgrounds (matrix columns)</span>
              <select
                className="h-10 rounded-md border border-line-strong bg-surface px-2"
                value={bgScale.name}
                onChange={(e) => update({ bg: e.target.value })}
              >
                {scales.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} + white, black
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="grid gap-1.5 text-sm">
              <legend className="mb-1.5 font-medium">Colour-vision simulation</legend>
              {CVD_TYPES.map((type: CvdType) => (
                <label key={type} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="cvd"
                    value={type}
                    checked={state.cvd === type}
                    onChange={() => update({ cvd: type })}
                    className="size-4 accent-accent"
                  />
                  {CVD_LABELS[type]}
                </label>
              ))}
              <p className="mt-1 text-xs text-muted">
                Applies to the swatches, matrix chips and preview. Ratios always describe the real colours.
              </p>
            </fieldset>
          </div>
        </Section>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <Section
          title="Tonal scales"
          headingId="scales-heading"
          description="Eleven steps per colour with even OKLab lightness. The exact input sits at the nearest step."
        >
          <div className="grid gap-5">
            {scales.map((scale) => (
              <ScaleStrip key={scale.name} scale={scale} cvd={state.cvd} />
            ))}
          </div>
        </Section>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:items-start">
          <ContrastMatrix
            textScale={textScale}
            bgScale={bgScale}
            selected={state.pair}
            cvd={state.cvd}
            onSelect={selectPair}
          />
          <PairDetail
            key={state.pair ? `${textScale.name}.${state.pair.text}.${bgScale.name}.${state.pair.bg}` : "none"}
            textScale={textScale}
            bgScale={bgScale}
            pair={state.pair}
            cvd={state.cvd}
            onSelect={selectPair}
          />
        </div>

        <ExportPanel scales={scales} query={query} />
      </div>
    </div>
  );
}
