import { describe, expect, it } from "vitest";
import { activeColumnCount, presetColumnCount, spanFor } from "./components/grid-layout";

describe("grid layout", () => {
  it("maps presets to their column counts", () => {
    expect(presetColumnCount("one")).toBe(1);
    expect(presetColumnCount("halves")).toBe(2);
    expect(presetColumnCount("thirds")).toBe(3);
    expect(presetColumnCount("quarters")).toBe(4);
    expect(presetColumnCount("unknown")).toBe(1);
  });

  it("keeps a populated slot active even when the preset hides it", () => {
    expect(activeColumnCount("halves", { column1: [{}], column2: [{}] })).toBe(2);
    expect(activeColumnCount("halves", { column4: [{}] })).toBe(4);
  });

  it("uses 12 columns on mobile and the preset ratio on larger screens", () => {
    expect(spanFor("halves", 0)).toEqual({ mobile: 12, tablet: 6, desktop: 6 });
    expect(spanFor("third-right", 0)).toEqual({ mobile: 12, tablet: 8, desktop: 8 });
  });

  it("honours per-column overrides", () => {
    expect(spanFor("halves", 0, { column1: { mobile: 6, desktop: 4 } })).toEqual({
      mobile: 6,
      tablet: 6,
      desktop: 4,
    });
  });
});