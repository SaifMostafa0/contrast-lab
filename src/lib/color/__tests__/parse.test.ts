import { describe, expect, it } from "vitest";
import { toHex } from "../hex";
import { parseColor, parseToRgb } from "../parse";

const asHex = (input: string) => {
  const rgb = parseToRgb(input);
  return rgb && toHex(rgb);
};

describe("parseColor", () => {
  it.each([
    ["#4c6ef5", "#4c6ef5"],
    ["4C6EF5", "#4c6ef5"],
    ["#abc", "#aabbcc"],
    ["#abcd", "#aabbcc"],
    ["#11223380", "#112233"],
    ["rgb(255, 0, 0)", "#ff0000"],
    ["rgba(255,0,0,0.5)", "#ff0000"],
    ["rgb(0 128 255)", "#0080ff"],
    ["rgb(0 128 255 / 50%)", "#0080ff"],
    ["rgb(100% 50% 0%)", "#ff8000"],
    ["RGB(10, 20, 30)", "#0a141e"],
    ["hsl(0, 100%, 50%)", "#ff0000"],
    ["hsl(120deg 100% 25%)", "#008000"],
    ["hsl(0.5turn 100% 50%)", "#00ffff"],
    ["hsla(240, 100%, 50%, 0.3)", "#0000ff"],
    ["hsl(210 40 50)", "#4d80b3"],
    ["oklch(62.8% 0.2577 29.23)", "#ff0000"],
    ["oklch(0.628 0.2577 29.23deg)", "#ff0000"],
    ["oklch(100% 0 0)", "#ffffff"],
    ["oklch(0.5 none none)", "#636363"],
  ])("%s -> %s", (input, expected) => {
    expect(asHex(input)).toBe(expected);
  });

  it("reports the syntax that was recognised", () => {
    expect(parseColor("#fff")?.syntax).toBe("hex");
    expect(parseColor("rgb(1 2 3)")?.syntax).toBe("rgb");
    expect(parseColor("hsl(1 2% 3%)")?.syntax).toBe("hsl");
    expect(parseColor("oklch(0.5 0.1 200)")?.syntax).toBe("oklch");
  });

  it("keeps out-of-gamut oklch() chroma for later gamut mapping", () => {
    const parsed = parseColor("oklch(0.7 0.4 150)");
    expect(parsed?.oklch.c).toBeCloseTo(0.4, 6);
  });

  it("reads oklch() chroma percentages against 0.4", () => {
    expect(parseColor("oklch(50% 50% 120)")?.oklch.c).toBeCloseTo(0.2, 6);
  });

  it.each([
    "",
    "blue",
    "#12",
    "#12345",
    "#ggg",
    "rgb(1, 2)",
    "rgb(1 2 3 4)",
    "rgb(1deg 2 3)",
    "hsl(10 20px 30%)",
    "oklch(0.5 0.1)",
    "oklch(0.5deg 0.1 20)",
    "lab(50 20 30)",
    "rgb(1,,2,3)",
  ])("rejects %j", (input) => {
    expect(parseColor(input)).toBeNull();
  });
});
