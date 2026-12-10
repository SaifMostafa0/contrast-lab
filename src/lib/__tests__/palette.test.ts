import { describe, expect, it } from "vitest";
import { buildScales, decodeState, defaultState, encodeState, sanitizeName, uniqueName } from "../palette";

describe("URL state", () => {
  it("round-trips a full state through the query string", () => {
    const state = {
      colors: [
        { name: "brand", hex: "#4c6ef5" },
        { name: "danger", hex: "#e03131" },
      ],
      text: "danger",
      bg: "brand",
      pair: { text: 700 as const, bg: "white" as const },
      cvd: "deuteranopia" as const,
    };
    const qs = encodeState(state);
    expect(qs).toBe("c=brand:4c6ef5,danger:e03131&text=danger&bg=brand&pair=700.white&cvd=deuteranopia");
    expect(decodeState(new URLSearchParams(qs))).toEqual(state);
  });

  it("omits values that equal their defaults", () => {
    expect(encodeState(defaultState())).toBe("c=brand:4c6ef5,accent:f08c00");
  });

  it("decodes Next.js searchParams records, taking the first of repeated keys", () => {
    const state = decodeState({ c: ["ink:111111", "x:222222"], pair: "50.950" });
    expect(state.colors).toEqual([{ name: "ink", hex: "#111111" }]);
    expect(state.pair).toEqual({ text: 50, bg: 950 });
  });

  it("falls back to defaults for missing or malformed input", () => {
    expect(decodeState({})).toEqual(defaultState());
    expect(decodeState({ c: "nope,zz:12" })).toEqual(defaultState());
    const s = decodeState({ c: "a:123456", text: "missing", pair: "75.white", cvd: "x-ray" });
    expect(s.text).toBe("a");
    expect(s.bg).toBe("a");
    expect(s.pair).toBeNull();
    expect(s.cvd).toBe("none");
  });

  it("accepts unnamed hex entries and invents names", () => {
    const s = decodeState({ c: "4c6ef5,#e03131" });
    expect(s.colors).toEqual([
      { name: "color-1", hex: "#4c6ef5" },
      { name: "color-2", hex: "#e03131" },
    ]);
  });

  it("caps the number of colours at six and de-duplicates names", () => {
    const s = decodeState({ c: Array.from({ length: 9 }, () => "x:000000").join(",") });
    expect(s.colors).toHaveLength(6);
    expect(new Set(s.colors.map((c) => c.name)).size).toBe(6);
  });

  it("rejects 3-digit hex in URLs so links stay canonical", () => {
    expect(decodeState({ c: "a:abc" })).toEqual(defaultState());
  });
});

describe("names", () => {
  it.each([
    ["Brand Blue", "brand-blue"],
    ["  --Accent!! ", "accent"],
    ["9lives", "lives"],
    ["a".repeat(40), "a".repeat(24)],
    ["<script>", "script"],
    ["123", ""],
  ])("sanitizeName(%j) = %j", (raw, expected) => {
    expect(sanitizeName(raw)).toBe(expected);
  });

  it("uniqueName appends a counter", () => {
    expect(uniqueName("brand", ["brand", "brand-2"])).toBe("brand-3");
    expect(uniqueName("", [])).toBe("color");
  });
});

describe("buildScales", () => {
  it("builds one eleven-step scale per colour", () => {
    const scales = buildScales(defaultState().colors);
    expect(scales.map((s) => s.name)).toEqual(["brand", "accent"]);
    expect(scales.every((s) => s.swatches.length === 11)).toBe(true);
  });
});
