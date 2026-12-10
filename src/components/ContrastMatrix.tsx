"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { contrastRatio, formatRatio, wcagGrade, type WcagGrade } from "@/lib/color/contrast";
import type { CvdType } from "@/lib/color/cvd";
import { resolveBg, simulatedHex, swatchColor } from "@/lib/lab";
import { BG_KEYS, type NamedScale, type Pair } from "@/lib/palette";
import { Section } from "./Section";

interface ContrastMatrixProps {
  textScale: NamedScale;
  bgScale: NamedScale;
  selected: Pair | null;
  cvd: CvdType;
  onSelect: (pair: Pair) => void;
}

const GRADE_STYLE: Record<WcagGrade, { short: string; className: string }> = {
  AAA: { short: "AAA", className: "text-pass" },
  AA: { short: "AA", className: "text-pass" },
  "AA Large": { short: "Large", className: "text-warn" },
  Fail: { short: "Fail", className: "text-fail" },
};

/**
 * WAI-ARIA grid pattern (https://www.w3.org/WAI/ARIA/apg/patterns/grid/): one tab stop with a
 * roving tabindex, arrow keys move between cells, Home/End jump within a row, Ctrl+Home/End to
 * the corners, PageUp/PageDown to the first/last row. Enter or Space (or a click) opens a pair.
 */
export function ContrastMatrix({ textScale, bgScale, selected, cvd, onSelect }: ContrastMatrixProps) {
  const rows = textScale.swatches;
  const cols = BG_KEYS;
  const initialRow = selected ? Math.max(0, rows.findIndex((s) => s.step === selected.text)) : 0;
  const initialCol = selected ? Math.max(0, cols.indexOf(selected.bg)) : 0;
  const [active, setActive] = useState<[number, number]>([initialRow, initialCol]);
  const cellRefs = useRef<Map<string, HTMLTableCellElement>>(new Map());

  const grid = useMemo(
    () =>
      rows.map((row) => {
        const fg = swatchColor(textScale, row);
        return cols.map((key) => {
          const bg = resolveBg(bgScale, key);
          const ratio = contrastRatio(fg.rgb, bg.rgb);
          return { fg, bg, key, ratio, grade: wcagGrade(ratio) };
        });
      }),
    [rows, cols, textScale, bgScale],
  );

  const passCount = grid.flat().filter((c) => c.ratio >= 4.5).length;

  const selectedCell = selected
    ? grid[rows.findIndex((s) => s.step === selected.text)]?.[cols.indexOf(selected.bg)]
    : undefined;
  const selectionSummary = selectedCell
    ? `Inspecting ${selectedCell.fg.label} on ${selectedCell.bg.label}: ${formatRatio(selectedCell.ratio)} to 1, ${selectedCell.grade}. Details in the pair preview.`
    : "";

  const focusCell = (r: number, c: number) => {
    const row = Math.min(rows.length - 1, Math.max(0, r));
    const col = Math.min(cols.length - 1, Math.max(0, c));
    setActive([row, col]);
    cellRefs.current.get(`${row}:${col}`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTableCellElement>, r: number, c: number) => {
    const keys: Record<string, () => void> = {
      ArrowRight: () => focusCell(r, c + 1),
      ArrowLeft: () => focusCell(r, c - 1),
      ArrowDown: () => focusCell(r + 1, c),
      ArrowUp: () => focusCell(r - 1, c),
      Home: () => (e.ctrlKey ? focusCell(0, 0) : focusCell(r, 0)),
      End: () => (e.ctrlKey ? focusCell(rows.length - 1, cols.length - 1) : focusCell(r, cols.length - 1)),
      PageUp: () => focusCell(0, c),
      PageDown: () => focusCell(rows.length - 1, c),
      Enter: () => onSelect({ text: rows[r].step, bg: cols[c] }),
      " ": () => onSelect({ text: rows[r].step, bg: cols[c] }),
    };
    const action = keys[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  };

  return (
    <Section
      title="Contrast matrix"
      headingId="matrix-heading"
      description={
        <>
          Rows are <strong className="font-semibold text-ink">{textScale.name}</strong> as text, columns are{" "}
          <strong className="font-semibold text-ink">{bgScale.name}</strong> (plus white and black) as background.{" "}
          {passCount} of {grid.flat().length} pairs reach AA for body text.
        </>
      }
    >
      <p id="matrix-help" className="sr-only">
        Use the arrow keys to move between pairs and Enter to inspect one.
      </p>
      <div
        role="region"
        aria-label="Contrast matrix, scrolls horizontally"
        className="relative -mx-4 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5"
      >
        <table
          role="grid"
          aria-labelledby="matrix-heading"
          aria-describedby="matrix-help"
          className="w-full min-w-[38rem] border-separate border-spacing-0.5 text-center"
        >
          <thead>
            <tr>
              <td className="w-14" />
              {cols.map((key) => {
                const bg = resolveBg(bgScale, key);
                return (
                  <th key={key} scope="col" className="px-0.5 pb-1 align-bottom text-[0.7rem] font-medium text-muted">
                    <span
                      aria-hidden="true"
                      className="mx-auto mb-1 block h-3 w-full max-w-8 rounded-sm border border-line"
                      style={{ background: simulatedHex(bg.rgb, cvd) }}
                    />
                    <span className="sr-only">background </span>
                    {typeof key === "number" ? key : key === "white" ? "white" : "black"}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {grid.map((cells, r) => {
              const row = rows[r];
              return (
                <tr key={row.step}>
                  <th scope="row" className="pr-1 text-right text-[0.7rem] font-medium text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="sr-only">text </span>
                      {row.step}
                      <span
                        aria-hidden="true"
                        className="inline-block size-3 rounded-sm border border-line"
                        style={{ background: simulatedHex(row.rgb, cvd) }}
                      />
                    </span>
                  </th>
                  {cells.map((cell, c) => {
                    const isActive = active[0] === r && active[1] === c;
                    const isSelected = selected?.text === row.step && selected?.bg === cell.key;
                    const grade = GRADE_STYLE[cell.grade];
                    return (
                      <td
                        key={cell.key}
                        role="gridcell"
                        ref={(el) => {
                          if (el) cellRefs.current.set(`${r}:${c}`, el);
                          else cellRefs.current.delete(`${r}:${c}`);
                        }}
                        tabIndex={isActive ? 0 : -1}
                        aria-selected={isSelected}
                        data-testid={`cell-${row.step}-${cell.key}`}
                        onClick={() => {
                          setActive([r, c]);
                          onSelect({ text: row.step, bg: cell.key });
                        }}
                        onFocus={() => setActive([r, c])}
                        onKeyDown={(e) => onKeyDown(e, r, c)}
                        className={`cursor-pointer rounded-md border px-0.5 py-1 align-middle hover:border-line-strong ${
                          isSelected ? "border-accent bg-sunken ring-1 ring-accent" : "border-line bg-surface"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="mx-auto mb-0.5 flex h-5 w-8 items-center justify-center rounded-sm text-[0.7rem] font-semibold"
                          style={{ background: simulatedHex(cell.bg.rgb, cvd), color: simulatedHex(cell.fg.rgb, cvd) }}
                        >
                          Aa
                        </span>
                        <span className="sr-only">
                          {cell.fg.label} on {cell.bg.label}:{" "}
                        </span>
                        <span className="block font-mono text-[0.7rem] leading-tight tabular">{formatRatio(cell.ratio, 1)}</span>
                        <span className={`block text-[0.65rem] font-semibold leading-tight ${grade.className}`}>
                          <span className="sr-only">, </span>
                          {grade.short}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p role="status" className="sr-only">
        {selectionSummary}
      </p>
      <p className="mt-3 text-xs text-muted">
        Ratios are truncated, never rounded up. <span className="font-semibold text-pass">AA</span> ≥ 4.5,{" "}
        <span className="font-semibold text-pass">AAA</span> ≥ 7, <span className="font-semibold text-warn">Large</span>{" "}
        ≥ 3 (AA for 24px, or 18.66px bold, text only).
      </p>
    </Section>
  );
}
