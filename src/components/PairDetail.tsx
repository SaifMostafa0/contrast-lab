"use client";

import { useMemo, useState } from "react";
import { apcaContrast, apcaGuidance } from "@/lib/color/apca";
import { contrastRatio, evaluateWcag, formatRatio, WCAG_THRESHOLDS, type WcagCheck } from "@/lib/color/contrast";
import { CVD_LABELS, simulateCvd, type CvdType } from "@/lib/color/cvd";
import { suggestLightnessFix, type FixSuggestion } from "@/lib/color/fix";
import { parseHex } from "@/lib/color/hex";
import { resolveBg, simulatedHex, swatchColor, type ResolvedColor } from "@/lib/lab";
import type { NamedScale, Pair } from "@/lib/palette";
import { CopyButton } from "./CopyButton";
import { Section } from "./Section";

interface PairDetailProps {
  textScale: NamedScale;
  bgScale: NamedScale;
  pair: Pair | null;
  cvd: CvdType;
  onSelect: (pair: Pair) => void;
}

const CHECKS: { key: WcagCheck; label: string; detail: string }[] = [
  { key: "aaNormal", label: "AA, normal text", detail: "SC 1.4.3" },
  { key: "aaLarge", label: "AA, large text", detail: "SC 1.4.3" },
  { key: "aaaNormal", label: "AAA, normal text", detail: "SC 1.4.6" },
  { key: "aaaLarge", label: "AAA, large text", detail: "SC 1.4.6" },
];

/** Suggestions that change lightness by more than this are no longer a "nudge" and are hidden. */
const MAX_FIX_DELTA_L = 0.3;

/** Keep the smaller of the two fixes always; keep the other only if it is still a small change. */
function pickFixes(text: FixSuggestion | null, bg: FixSuggestion | null) {
  const size = (f: FixSuggestion | null) => (f ? Math.abs(f.deltaL) : Infinity);
  const textFirst = size(text) <= size(bg);
  const keep = (f: FixSuggestion | null, primary: boolean) =>
    f && (primary || Math.abs(f.deltaL) <= MAX_FIX_DELTA_L) ? f : null;
  return { fixText: keep(text, textFirst), fixBg: keep(bg, !textFirst) };
}

type PreviewOverride = { side: "text" | "bg"; hex: string } | null;

export function PairDetail({ textScale, bgScale, pair, cvd, onSelect }: PairDetailProps) {
  // Reset by the parent's `key` whenever the selected pair changes.
  const [override, setOverride] = useState<PreviewOverride>(null);

  const data = useMemo(() => {
    if (!pair) return null;
    const textSwatch = textScale.swatches.find((s) => s.step === pair.text);
    if (!textSwatch) return null;
    const fg = swatchColor(textScale, textSwatch);
    const bg = resolveBg(bgScale, pair.bg);
    const ratio = contrastRatio(fg.rgb, bg.rgb);
    const wcag = evaluateWcag(ratio);
    const lc = apcaContrast(fg.rgb, bg.rgb);
    const { fixText, fixBg } = wcag.aaNormal
      ? { fixText: null, fixBg: null }
      : pickFixes(
          suggestLightnessFix(fg.rgb, bg.rgb, WCAG_THRESHOLDS.aaNormal),
          suggestLightnessFix(bg.rgb, fg.rgb, WCAG_THRESHOLDS.aaNormal),
        );
    const index = textScale.swatches.indexOf(textSwatch);
    const nearestStep = wcag.aaNormal
      ? null
      : (textScale.swatches
          .map((s, i) => ({ s, distance: Math.abs(i - index), ratio: contrastRatio(s.rgb, bg.rgb) }))
          .filter((x) => x.ratio >= WCAG_THRESHOLDS.aaNormal)
          .sort((a, b) => a.distance - b.distance)[0] ?? null);
    return { fg, bg, ratio, wcag, lc, fixText, fixBg, nearestStep };
  }, [pair, textScale, bgScale]);

  if (!pair || !data) {
    return (
      <Section title="Pair preview" headingId="detail-heading">
        <p className="text-sm text-muted">
          Select a cell in the matrix to see a live text sample, the full WCAG and APCA readout, and fixes for failing
          pairs.
        </p>
      </Section>
    );
  }

  const { fg, bg, ratio, wcag, lc, fixText, fixBg, nearestStep } = data;
  const previewFg = override?.side === "text" ? parseHex(override.hex)! : fg.rgb;
  const previewBg = override?.side === "bg" ? parseHex(override.hex)! : bg.rgb;
  const previewRatio = contrastRatio(previewFg, previewBg);
  const simulatedRatio =
    cvd === "none" ? null : contrastRatio(simulateCvd(previewFg, cvd), simulateCvd(previewBg, cvd));

  return (
    <Section
      title="Pair preview"
      headingId="detail-heading"
      description={
        <span data-testid="pair-title">
          <strong className="font-semibold text-ink">{fg.label}</strong> text on{" "}
          <strong className="font-semibold text-ink">{bg.label}</strong>
        </span>
      }
    >
      <div
        data-testid="pair-preview"
        className="rounded-lg border border-line p-4"
        style={{ background: simulatedHex(previewBg, cvd), color: simulatedHex(previewFg, cvd) }}
      >
        {/* Sample text is drawn in the pair's own colours on purpose, failing pairs included. */}
        <p className="text-2xl font-semibold leading-tight tracking-tight">Large heading, 24px</p>
        <p className="mt-2 text-base leading-relaxed">
          Body copy at 16px. The quick brown fox jumps over the lazy dog, 0123456789.
        </p>
        <p className="mt-1 text-sm">Small print and captions at 14px.</p>
        <span
          className="mt-3 inline-block rounded-md border-2 px-3 py-1 text-sm font-semibold"
          style={{ borderColor: simulatedHex(previewFg, cvd) }}
        >
          Outline button
        </span>
      </div>
      {override ? (
        <p className="mt-2 text-xs text-warn" role="status">
          Previewing suggested {override.side === "text" ? "text" : "background"} colour {override.hex} (
          {formatRatio(previewRatio)}:1).{" "}
          <button type="button" className="font-semibold underline" onClick={() => setOverride(null)}>
            Show original
          </button>
        </p>
      ) : null}
      {simulatedRatio !== null ? (
        <p className="mt-2 text-xs text-muted">
          Simulating {CVD_LABELS[cvd].toLowerCase()}: the simulated colours measure {formatRatio(simulatedRatio)}:1.
        </p>
      ) : null}

      <div className="mt-4 flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted">WCAG 2.2 contrast ratio</p>
        <p className="font-mono text-2xl font-semibold tabular" data-testid="pair-ratio">
          {formatRatio(ratio)}
          <span className="text-base text-muted">:1</span>
        </p>
      </div>
      <ul className="mt-2 grid gap-1 text-sm">
        {CHECKS.map((check) => {
          const pass = wcag[check.key];
          return (
            <li key={check.key} className="flex items-center justify-between gap-2 rounded-md bg-sunken px-2.5 py-1.5">
              <span>
                {check.label}{" "}
                <span className="text-xs text-muted">
                  ≥ {WCAG_THRESHOLDS[check.key]}:1, {check.detail}
                </span>
              </span>
              <span className={`inline-flex items-center gap-1 font-semibold ${pass ? "text-pass" : "text-fail"}`}>
                <span aria-hidden="true">{pass ? "✓" : "✕"}</span>
                {pass ? "Pass" : "Fail"}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 rounded-md border border-line p-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm">
            APCA <span className="text-muted">(WCAG 3 draft method)</span>
          </p>
          <p className="font-mono text-lg font-semibold tabular" data-testid="pair-apca">
            Lc {lc.toFixed(1)}
          </p>
        </div>
        <p className="mt-1 text-xs text-muted">
          {apcaGuidance(lc)}. A secondary, provisional readout: WCAG 2.x is the current standard.
        </p>
      </div>

      {!wcag.aaNormal ? (
        <div className="mt-4" data-testid="fix-it">
          <h3 className="text-sm font-semibold">Fix it</h3>
          <p className="mt-1 text-xs text-muted">Smallest OKLCH lightness change that reaches 4.5:1, keeping hue.</p>
          <ul className="mt-2 grid gap-2">
            {fixText ? (
              <FixRow
                testId="fix-text"
                title="Adjust text"
                original={fg}
                fix={fixText}
                previewing={override?.side === "text" && override.hex === fixText.hex}
                onPreview={(on) => setOverride(on ? { side: "text", hex: fixText.hex } : null)}
              />
            ) : null}
            {fixBg ? (
              <FixRow
                testId="fix-bg"
                title="Adjust background"
                original={bg}
                fix={fixBg}
                previewing={override?.side === "bg" && override.hex === fixBg.hex}
                onPreview={(on) => setOverride(on ? { side: "bg", hex: fixBg.hex } : null)}
              />
            ) : null}
            {!fixText && !fixBg ? (
              <li className="text-sm text-muted">No lightness of either colour&apos;s hue reaches 4.5:1 against the other.</li>
            ) : null}
            {nearestStep ? (
              <li className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-sunken px-2.5 py-2 text-sm">
                <span>
                  Nearest passing step: <strong className="font-semibold">{textScale.name}-{nearestStep.s.step}</strong>{" "}
                  <span className="font-mono text-xs text-muted">{formatRatio(nearestStep.ratio)}:1</span>
                </span>
                <button
                  type="button"
                  onClick={() => onSelect({ text: nearestStep.s.step, bg: pair.bg })}
                  className="h-8 rounded-md bg-accent px-3 text-sm font-semibold text-accent-ink"
                >
                  Use {nearestStep.s.step}
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </Section>
  );
}

function FixRow({
  testId,
  title,
  original,
  fix,
  previewing,
  onPreview,
}: {
  testId: string;
  title: string;
  original: ResolvedColor;
  fix: FixSuggestion;
  previewing: boolean;
  onPreview: (on: boolean) => void;
}) {
  return (
    <li data-testid={testId} className="rounded-md bg-sunken px-2.5 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{title}</span>
        <span className="inline-flex items-center gap-1 font-mono text-xs">
          <span aria-hidden="true" className="size-3 rounded-sm border border-line" style={{ background: original.hex }} />
          {original.hex}
          <span aria-hidden="true">→</span>
          <span className="sr-only"> to </span>
          <span aria-hidden="true" className="size-3 rounded-sm border border-line" style={{ background: fix.hex }} />
          {fix.hex}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">
        {fix.direction === "darker" ? "Darker" : "Lighter"} by ΔL {Math.abs(fix.deltaL * 100).toFixed(1)}%, reaching{" "}
        {formatRatio(fix.ratio)}:1
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={previewing}
          onClick={() => onPreview(!previewing)}
          className="h-9 rounded-md border border-line-strong bg-surface px-3 text-sm font-medium hover:bg-canvas aria-pressed:border-accent aria-pressed:text-accent"
        >
          Preview
        </button>
        <CopyButton text={fix.hex} label={`${title.toLowerCase()} colour ${fix.hex}`} />
      </div>
    </li>
  );
}
