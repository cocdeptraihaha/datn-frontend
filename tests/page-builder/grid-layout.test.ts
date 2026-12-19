import { describe, expect, it } from "vitest";
import {
  activeColumnCount,
  gridPresetOptions,
  gridStickyColumnOptions,
  isStickyColumn,
  presetColumnCount,
  spanFor,
} from "@/page-builder/components/grid-layout";

describe("grid layout", () => {
  it("maps presets to their column counts", () => {
    expect(presetColumnCount("one")).toBe(1);
    expect(presetColumnCount("halves")).toBe(2);
    expect(presetColumnCount("thirds")).toBe(3);
    expect(presetColumnCount("quarters")).toBe(4);
    expect(presetColumnCount("unknown")).toBe(1);
  });

  it("offers 1-4 horizontal cells spanning 12 tracks on every device", () => {
    expect(gridPresetOptions.map((option) => option.value)).toEqual([
      "one",
      "halves",
      "third-left",
      "third-right",
      "thirds",
      "quarters",
    ]);

    for (const preset of gridPresetOptions.map((option) => option.value)) {
      const count = presetColumnCount(preset);
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(4);

      const spans = Array.from({ length: count }, (_, index) => spanFor(preset, index));
      expect(spans.every((span) => span.mobile === 12)).toBe(true);
      expect(spans.reduce((total, span) => total + span.tablet, 0)).toBe(12);
      expect(spans.reduce((total, span) => total + span.desktop, 0)).toBe(12);
    }
  });

  it("keeps a populated slot active even when the preset hides it", () => {
    expect(activeColumnCount("halves", { column1: [{}], column2: [{}] })).toBe(2);
    expect(activeColumnCount("halves", { column4: [{}] })).toBe(4);
    expect(activeColumnCount("one", { column2: [{}], column4: [{}] })).toBe(4);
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

  it("marks only the second column as sticky when stickyColumn is column2", () => {
    expect(isStickyColumn("column2", 1)).toBe(true);
    expect(isStickyColumn("column2", 0)).toBe(false);
    expect(isStickyColumn(undefined, 1)).toBe(false);
    expect(gridStickyColumnOptions.map((option) => option.value)).toContain("column2");
  });
});