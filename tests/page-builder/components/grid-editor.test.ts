import { describe, expect, it } from "vitest";
import {
  applyPairSpans,
  columnPercent,
  defaultMergeDestination,
  equalPresetForCount,
  findGridSectionProps,
  gridBreakpointForWidth,
  mergeSlotsForReduce,
  pairSpansAfterDrag,
  removedColumnsWithContent,
  spansAfterCountChange,
  updateGridSectionProps,
} from "@/page-builder/components/grid-editor";
import type { Data } from "@puckeditor/core";

describe("grid editor helpers", () => {
  it("maps 1-4 column counts to equal presets and clamps out-of-range counts", () => {
    expect(equalPresetForCount(1)).toBe("one");
    expect(equalPresetForCount(2)).toBe("halves");
    expect(equalPresetForCount(3)).toBe("thirds");
    expect(equalPresetForCount(4)).toBe("quarters");
    expect(equalPresetForCount(0)).toBe("one");
    expect(equalPresetForCount(9)).toBe("quarters");
  });

  it("matches the CSS container breakpoints at 640px and 1024px", () => {
    expect(gridBreakpointForWidth(390)).toBe("mobile");
    expect(gridBreakpointForWidth(639)).toBe("mobile");
    expect(gridBreakpointForWidth(640)).toBe("tablet");
    expect(gridBreakpointForWidth(768)).toBe("tablet");
    expect(gridBreakpointForWidth(1024)).toBe("desktop");
    expect(gridBreakpointForWidth(1280)).toBe("desktop");
    expect(columnPercent(6)).toBe(50);
    expect(columnPercent(5)).toBe(42);
    expect(columnPercent(12)).toBe(100);
  });

  it("rebalances an adjacent same-row pair inside its 12-unit share", () => {
    expect(pairSpansAfterDrag(0.75, 6, 6)).toEqual({ left: 9, right: 3 });
    expect(pairSpansAfterDrag(0.5, 4, 4)).toEqual({ left: 4, right: 4 });
    expect(pairSpansAfterDrag(0, 6, 6)).toEqual({ left: 1, right: 11 });
    expect(pairSpansAfterDrag(1, 6, 6)).toEqual({ left: 11, right: 1 });
    // A two-column grid keeps the full row on 12 units; a 3-column pair keeps its 8-unit share.
    expect(pairSpansAfterDrag(0.34, 4, 4)).toEqual({ left: 3, right: 5 });
  });

  it("splits a stacked pair (default mobile 12/12) into a full 12-unit row", () => {
    expect(pairSpansAfterDrag(0.25, 12, 12)).toEqual({ left: 3, right: 9 });
    expect(pairSpansAfterDrag(0.5, 12, 12)).toEqual({ left: 6, right: 6 });
    expect(pairSpansAfterDrag(1, 12, 12)).toEqual({ left: 11, right: 1 });
  });

  it("writes only the edited breakpoint and drops values equal to the preset base", () => {
    expect(applyPairSpans("halves", undefined, 0, "desktop", 8, 4)).toEqual({
      column1: { desktop: 8 },
      column2: { desktop: 4 },
    });
    expect(
      applyPairSpans("halves", { column1: { mobile: 6, desktop: 8 }, column2: { desktop: 4 } }, 0, "tablet", 7, 5),
    ).toEqual({
      column1: { mobile: 6, desktop: 8, tablet: 7 },
      column2: { desktop: 4, tablet: 5 },
    });
    expect(applyPairSpans("halves", { column1: { desktop: 8 }, column2: { desktop: 4 } }, 0, "desktop", 6, 6)).toBeUndefined();
  });

  it("keeps mobile stacked by default and splits equally when the count changes", () => {
    expect(spansAfterCountChange("halves", undefined, 2, 3)).toEqual({ preset: "thirds", spans: undefined });
    expect(spansAfterCountChange("thirds", undefined, 3, 2)).toEqual({ preset: "halves", spans: undefined });
    expect(spansAfterCountChange("quarters", undefined, 4, 1)).toEqual({ preset: "one", spans: undefined });

    const splitMobile = { column1: { mobile: 6 }, column2: { mobile: 6 } };
    expect(spansAfterCountChange("halves", splitMobile, 2, 3)).toEqual({
      preset: "thirds",
      spans: { column1: { mobile: 4 }, column2: { mobile: 4 }, column3: { mobile: 4 } },
    });

    const customDesktop = { column1: { desktop: 8 }, column2: { desktop: 4 } };
    expect(spansAfterCountChange("halves", customDesktop, 2, 2)).toEqual({ preset: "halves", spans: undefined });
    expect(spansAfterCountChange("halves", customDesktop, 2, 4)).toEqual({ preset: "quarters", spans: undefined });
  });

  it("lists removed columns with content and merges them into the chosen destination in order", () => {
    const card = (id: string) => ({ type: "IconCard", props: { id, title: id } });
    const slots = {
      column1: [card("a")],
      column2: [],
      column3: [card("c1"), card("c2")],
      column4: [card("d")],
    };

    expect(removedColumnsWithContent(slots, 4, 2)).toEqual(["column3", "column4"]);
    expect(removedColumnsWithContent(slots, 4, 4)).toEqual([]);
    expect(defaultMergeDestination("column3", 2)).toBe("column2");
    expect(defaultMergeDestination("column4", 3)).toBe("column3");

    const merged = mergeSlotsForReduce(slots, 4, 2, { column3: "column1", column4: "column2" });
    expect(merged.column1).toEqual([card("a"), card("c1"), card("c2")]);
    expect(merged.column2).toEqual([card("d")]);
    expect(merged.column3).toEqual([]);
    expect(merged.column4).toEqual([]);
    expect(merged.column1?.map((block) => (block as { props: { id: string } }).props.id)).toEqual(["a", "c1", "c2"]);
  });

  it("finds and updates only the targeted GridSection inside Puck data", () => {
    const data = {
      content: [
        { type: "HeroSection", props: { id: "hero", title: "Hi" } },
        { type: "GridSection", props: { id: "grid-1", preset: "halves", column1: [], column2: [] } },
        { type: "GridSection", props: { id: "grid-2", preset: "thirds", column1: [] } },
      ],
      root: { props: { title: "Trang" } },
      zones: {},
    } as unknown as Data;

    expect(findGridSectionProps(data, "grid-2")?.preset).toBe("thirds");
    expect(findGridSectionProps(data, "missing")).toBeNull();

    const next = updateGridSectionProps(data, "grid-1", (props) => ({ ...props, preset: "quarters" }));
    expect((next.content[1]?.props as { preset?: string }).preset).toBe("quarters");
    expect((next.content[2]?.props as { preset?: string }).preset).toBe("thirds");
    expect(next.content[0]).toBe(data.content[0]);
    expect(updateGridSectionProps(data, "missing", (props) => props)).toBe(data);
  });
});
