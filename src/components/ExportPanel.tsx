"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { EXPORT_FORMATS, exportPalette, type ExportFormat } from "@/lib/export";
import type { NamedScale } from "@/lib/palette";
import { CopyButton } from "./CopyButton";
import { Section } from "./Section";

/** Tabs follow the WAI-ARIA tabs pattern with automatic activation. */
export function ExportPanel({ scales, query }: { scales: NamedScale[]; query: string }) {
  const [format, setFormat] = useState<ExportFormat>("css");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const code = exportPalette(format, scales);
  const current = EXPORT_FORMATS.find((f) => f.id === format)!;

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const last = EXPORT_FORMATS.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setFormat(EXPORT_FORMATS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <Section
      title="Export"
      headingId="export-heading"
      description="Values are the exact 8-bit colours shown above, written as oklch() (with hex in the CSS and JSON)."
      actions={
        <CopyButton
          text={() => `${window.location.origin}${window.location.pathname}?${query}`}
          label="link to this palette"
        >
          Copy share link
        </CopyButton>
      }
    >
      <div role="tablist" aria-label="Export format" className="flex flex-wrap gap-1 border-b border-line">
        {EXPORT_FORMATS.map((f, i) => {
          const selected = f.id === format;
          return (
            <button
              key={f.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${f.id}`}
              aria-selected={selected}
              aria-controls="export-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setFormat(f.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`-mb-px h-10 border-b-2 px-3 text-sm font-medium ${
                selected ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id="export-panel" aria-labelledby={`tab-${format}`} className="pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-muted">{current.filename}</span>
          <CopyButton text={code} label={current.label} />
        </div>
        <pre
          tabIndex={0}
          aria-label={`${current.label} code`}
          className="max-h-80 overflow-auto rounded-md bg-sunken p-3 font-mono text-xs leading-relaxed"
        >
          <code>{code}</code>
        </pre>
      </div>
    </Section>
  );
}
