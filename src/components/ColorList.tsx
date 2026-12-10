"use client";

import { useId, useState } from "react";
import { gamutMap } from "@/lib/color/gamut";
import { quantize, toHex } from "@/lib/color/hex";
import { parseColor } from "@/lib/color/parse";
import { MAX_COLORS, sanitizeName, uniqueName, type LabState } from "@/lib/palette";
import { Section } from "./Section";

const SUGGESTIONS = ["#2f9e44", "#e64980", "#7048e8", "#1098ad", "#e03131", "#f59f00", "#495057"];

interface ColorListProps {
  state: LabState;
  onChange: (updater: (s: LabState) => LabState) => void;
}

export function ColorList({ state, onChange }: ColorListProps) {
  const [announcement, setAnnouncement] = useState("");

  const setHex = (index: number, hex: string) =>
    onChange((s) => ({ ...s, colors: s.colors.map((c, i) => (i === index ? { ...c, hex } : c)) }));

  const rename = (index: number, raw: string): string => {
    const old = state.colors[index].name;
    const others = state.colors.filter((_, i) => i !== index).map((c) => c.name);
    const name = uniqueName(sanitizeName(raw) || old, others);
    if (name === old) return name;
    onChange((s) => ({
      ...s,
      colors: s.colors.map((c, i) => (i === index ? { ...c, name } : c)),
      text: s.text === old ? name : s.text,
      bg: s.bg === old ? name : s.bg,
    }));
    return name;
  };

  const add = () => {
    if (state.colors.length >= MAX_COLORS) return;
    const used = new Set(state.colors.map((c) => c.hex));
    const hex = SUGGESTIONS.find((h) => !used.has(h)) ?? "#495057";
    const name = uniqueName(`color-${state.colors.length + 1}`, state.colors.map((c) => c.name));
    onChange((s) => ({ ...s, colors: [...s.colors, { name, hex }] }));
    setAnnouncement(`Added ${name}`);
  };

  const remove = (index: number) => {
    if (state.colors.length <= 1) return;
    const removed = state.colors[index].name;
    onChange((s) => {
      const colors = s.colors.filter((c) => c.name !== removed);
      const text = s.text === removed ? colors[0].name : s.text;
      return { ...s, colors, text, bg: s.bg === removed ? text : s.bg };
    });
    setAnnouncement(`Removed ${removed}`);
  };

  return (
    <Section
      title="Colours"
      headingId="colors-heading"
      description={
        <>
          Hex, <code className="font-mono text-[0.85em]">rgb()</code>, <code className="font-mono text-[0.85em]">hsl()</code> or{" "}
          <code className="font-mono text-[0.85em]">oklch()</code>.
        </>
      }
    >
      <ul className="grid gap-3">
        {state.colors.map((color, index) => (
          <li key={index}>
            <ColorRow
              name={color.name}
              hex={color.hex}
              index={index}
              canRemove={state.colors.length > 1}
              onHex={(hex) => setHex(index, hex)}
              onRename={(raw) => rename(index, raw)}
              onRemove={() => remove(index)}
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={add}
        disabled={state.colors.length >= MAX_COLORS}
        className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-dashed border-line-strong text-sm font-medium hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span aria-hidden="true">+</span> Add colour
        <span className="sr-only">({state.colors.length} of {MAX_COLORS} used)</span>
      </button>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </Section>
  );
}

interface ColorRowProps {
  name: string;
  hex: string;
  index: number;
  canRemove: boolean;
  onHex: (hex: string) => void;
  onRename: (raw: string) => string;
  onRemove: () => void;
}

function ColorRow({ name, hex, index, canRemove, onHex, onRename, onRemove }: ColorRowProps) {
  const id = useId();
  const [draft, setDraft] = useState(hex);
  const [lastHex, setLastHex] = useState(hex);
  const [nameDraft, setNameDraft] = useState(name);
  const [lastName, setLastName] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // Keep drafts in step when the colour changes from elsewhere (picker, removal reindexing).
  if (hex !== lastHex) {
    setLastHex(hex);
    if (parseColor(draft) === null || toHexOf(draft) !== hex) setDraft(hex);
  }
  if (name !== lastName) {
    setLastName(name);
    setNameDraft(name);
  }

  const tryCommit = (value: string, final: boolean) => {
    const parsed = parseColor(value);
    if (!parsed) {
      if (final) setError("Not a colour I can read. Try #4c6ef5, rgb(76 110 245) or oklch(0.6 0.2 265).");
      return;
    }
    setError(null);
    const mapped = parsed.rgb ? null : gamutMap(parsed.oklch);
    const next = parsed.rgb ? toHex(parsed.rgb) : toHex(quantize(mapped!.rgb));
    setNote(
      mapped?.clipped
        ? `Outside sRGB: chroma reduced from ${mapped.requestedChroma.toFixed(3)} to ${mapped.oklch.c.toFixed(3)} (shown as ${next}).`
        : null,
    );
    setLastHex(next);
    onHex(next);
  };

  const describedBy = [error ? `${id}-error` : null, note ? `${id}-note` : null].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset className="rounded-lg border border-line p-3">
      <legend className="sr-only">Colour {index + 1}: {name}</legend>
      <div className="flex items-center gap-2">
        <label className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-md border border-line-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus" style={{ background: hex }}>
          <span className="sr-only">Pick {name}</span>
          <input
            type="color"
            value={hex}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
              setNote(null);
              setLastHex(e.target.value);
              onHex(e.target.value);
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <div className="grid min-w-0 flex-1 gap-1">
          <label htmlFor={`${id}-name`} className="sr-only">
            Name for colour {index + 1}
          </label>
          <input
            id={`${id}-name`}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => setNameDraft(onRename(nameDraft) || name)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            spellCheck={false}
            autoComplete="off"
            className="h-7 rounded px-1 text-sm font-semibold hover:bg-sunken focus:bg-sunken"
          />
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted hover:bg-sunken hover:text-ink disabled:invisible"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
          <span className="sr-only">Remove {name}</span>
        </button>
      </div>
      <label htmlFor={`${id}-value`} className="mt-2 block text-xs font-medium text-muted">
        Value
      </label>
      <input
        id={`${id}-value`}
        data-testid={`color-input-${index}`}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          tryCommit(e.target.value, false);
        }}
        onBlur={() => tryCommit(draft, true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") tryCommit(draft, true);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        className="mt-1 h-10 w-full rounded-md border border-line-strong bg-surface px-2 font-mono text-sm aria-invalid:border-fail"
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-fail">
          {error}
        </p>
      ) : null}
      {note ? (
        <p id={`${id}-note`} role="status" className="mt-1.5 text-xs text-warn">
          {note}
        </p>
      ) : null}
    </fieldset>
  );
}

function toHexOf(value: string): string | null {
  const parsed = parseColor(value);
  if (!parsed) return null;
  return parsed.rgb ? toHex(parsed.rgb) : toHex(quantize(gamutMap(parsed.oklch).rgb));
}
