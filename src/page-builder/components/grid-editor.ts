import type { Data } from "@puckeditor/core";
import { normalizePreset, spanFor } from "./grid-layout";
import type { GridColumnSpan, GridPreset, GridSectionProps, GridSlotName } from "@/page-builder/types";

export const GRID_COLUMN_COUNTS = [1, 2, 3, 4] as const;
export const GRID_BREAKPOINTS = ["mobile", "tablet", "desktop"] as const;
export type GridBreakpoint = (typeof GRID_BREAKPOINTS)[number];
export const GRID_SLOT_NAMES: GridSlotName[] = ["column1", "column2", "column3", "column4"];

export type GridSpans = Partial<Record<GridSlotName, GridColumnSpan>>;
export type GridSlots = Partial<Record<GridSlotName, unknown[]>>;

export const clampColumnCount = (count: number): number =>
  Math.min(Math.max(Math.round(count), 1), 4);

export const equalPresetForCount = (count: number): GridPreset => {
  const presets: Record<number, GridPreset> = { 1: "one", 2: "halves", 3: "thirds", 4: "quarters" };
  return presets[clampColumnCount(count)] ?? "one";
};

export const gridBreakpointForWidth = (width: number): GridBreakpoint =>
  width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop";

export const columnPercent = (units: number): number =>
  Math.round((Math.min(Math.max(units, 0), 12) / 12) * 100);

/** Units for one side of an adjacent pair dragged to `fraction` of the pair width. */
export const pairSpansAfterDrag = (
  fraction: number,
  left: number,
  right: number,
): { left: number; right: number } => {
  const clamped = Math.min(Math.max(fraction, 0), 1);
  const total = left + right;

  if (total > 12) {
    // Stacked pair (e.g. default mobile 12/12): the drag splits the row.
    const nextLeft = Math.min(Math.max(Math.round(12 * clamped), 1), 11);
    return { left: nextLeft, right: 12 - nextLeft };
  }

  const nextLeft = Math.min(Math.max(Math.round(total * clamped), 1), Math.max(total - 1, 1));
  return { left: nextLeft, right: total - nextLeft };
};

const setSpanValue = (
  spans: GridSpans | undefined,
  slot: GridSlotName,
  breakpoint: GridBreakpoint,
  value: number,
  base: number,
): GridSpans | undefined => {
  const next: GridSpans = { ...(spans ?? {}) };
  const span: GridColumnSpan = { ...(next[slot] ?? {}) };

  if (value === base) {
    delete span[breakpoint];
  } else {
    span[breakpoint] = value;
  }

  if (Object.keys(span).length > 0) {
    next[slot] = span;
  } else {
    delete next[slot];
  }

  return Object.keys(next).length > 0 ? next : undefined;
};

export const applyPairSpans = (
  preset: string | undefined,
  spans: GridSpans | undefined,
  pairIndex: number,
  breakpoint: GridBreakpoint,
  left: number,
  right: number,
): GridSpans | undefined => {
  const normalized = normalizePreset(preset);
  let next = setSpanValue(spans, GRID_SLOT_NAMES[pairIndex], breakpoint, left, spanFor(normalized, pairIndex)[breakpoint]);
  next = setSpanValue(next, GRID_SLOT_NAMES[pairIndex + 1], breakpoint, right, spanFor(normalized, pairIndex + 1)[breakpoint]);
  return next;
};

/** Equal columns on a new count; stacked breakpoints stay stacked, split ones rebalance equally. */
export const spansAfterCountChange = (
  preset: string | undefined,
  spans: GridSpans | undefined,
  fromCount: number,
  toCount: number,
): { preset: GridPreset; spans: GridSpans | undefined } => {
  const nextPreset = equalPresetForCount(toCount);
  const from = clampColumnCount(fromCount);
  const to = clampColumnCount(toCount);
  let nextSpans: GridSpans | undefined;

  for (const breakpoint of GRID_BREAKPOINTS) {
    const stacked = Array.from({ length: from }, (_, index) => spanFor(normalizePreset(preset), index, spans)[breakpoint]).every(
      (value) => value >= 12,
    );
    const equal = to === 1 ? 12 : 12 / to;

    for (let index = 0; index < to; index += 1) {
      const value = stacked ? 12 : equal;
      const base = spanFor(nextPreset, index)[breakpoint];
      if (value !== base) {
        nextSpans = setSpanValue(nextSpans, GRID_SLOT_NAMES[index], breakpoint, value, base);
      }
    }
  }

  return { preset: nextPreset, spans: nextSpans };
};

export const removedColumnsWithContent = (slots: GridSlots, fromCount: number, toCount: number): GridSlotName[] =>
  GRID_SLOT_NAMES.slice(clampColumnCount(toCount), clampColumnCount(fromCount)).filter((name) => (slots[name]?.length ?? 0) > 0);

export const defaultMergeDestination = (slot: GridSlotName, toCount: number): GridSlotName => {
  const remaining = GRID_SLOT_NAMES.slice(0, clampColumnCount(toCount));
  return remaining[Math.min(Math.max(GRID_SLOT_NAMES.indexOf(slot) - 1, 0), remaining.length - 1)] ?? "column1";
};

export const mergeSlotsForReduce = (
  slots: GridSlots,
  fromCount: number,
  toCount: number,
  destinations: Partial<Record<GridSlotName, GridSlotName>>,
): GridSlots => {
  const next: GridSlots = { ...slots };

  for (const removed of removedColumnsWithContent(slots, fromCount, toCount)) {
    const destination = destinations[removed] ?? defaultMergeDestination(removed, toCount);
    next[destination] = [...(next[destination] ?? []), ...(slots[removed] ?? [])];
    next[removed] = [];
  }

  return next;
};

export const findGridSectionProps = (data: Data | null | undefined, id: string | undefined): GridSectionProps | null => {
  if (!data || !id) {
    return null;
  }

  const item = (data.content ?? []).find((block) => block.type === "GridSection" && block.props?.id === id);
  return (item?.props as unknown as GridSectionProps | undefined) ?? null;
};

export const updateGridSectionProps = <T extends Data>(
  data: T,
  id: string,
  updater: (props: GridSectionProps) => GridSectionProps,
): T => {
  let changed = false;
  const content = (data.content ?? []).map((block) => {
    if (block.type !== "GridSection" || block.props?.id !== id) {
      return block;
    }

    const current = block.props as unknown as GridSectionProps;
    const next = updater(current);
    if (next === current) {
      return block;
    }

    changed = true;
    return { ...block, props: next as unknown as Record<string, unknown> };
  });

  return changed ? ({ ...data, content } as T) : data;
};
