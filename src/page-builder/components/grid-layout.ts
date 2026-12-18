import type { GridColumnSpan, GridPreset, GridSlotName, GridStickyColumn } from "@/page-builder/types";

export const gridSlotNames: GridSlotName[] = ["column1", "column2", "column3", "column4"];

export const gridStickyColumnOptions: { label: string; value: "" | GridStickyColumn }[] = [
  { label: "Không ghim", value: "" },
  { label: "Ghim cột 2 trên máy tính", value: "column2" },
];

export const isStickyColumn = (stickyColumn: GridStickyColumn | undefined, index: number): boolean =>
  stickyColumn === "column2" && index === 1;

export const gridPresetOptions: { value: GridPreset; label: string }[] = [
  { value: "one", label: "Một cột" },
  { value: "halves", label: "1/2 - 1/2" },
  { value: "third-left", label: "1/3 - 2/3" },
  { value: "third-right", label: "2/3 - 1/3" },
  { value: "thirds", label: "Ba cột đều" },
  { value: "quarters", label: "Bốn cột đều" },
];

const presetSpans: Record<GridPreset, GridColumnSpan[]> = {
  one: [{ mobile: 12, tablet: 12, desktop: 12 }],
  halves: [
    { mobile: 12, tablet: 6, desktop: 6 },
    { mobile: 12, tablet: 6, desktop: 6 },
  ],
  "third-left": [
    { mobile: 12, tablet: 4, desktop: 4 },
    { mobile: 12, tablet: 8, desktop: 8 },
  ],
  "third-right": [
    { mobile: 12, tablet: 8, desktop: 8 },
    { mobile: 12, tablet: 4, desktop: 4 },
  ],
  thirds: [
    { mobile: 12, tablet: 4, desktop: 4 },
    { mobile: 12, tablet: 4, desktop: 4 },
    { mobile: 12, tablet: 4, desktop: 4 },
  ],
  quarters: [
    { mobile: 12, tablet: 3, desktop: 3 },
    { mobile: 12, tablet: 3, desktop: 3 },
    { mobile: 12, tablet: 3, desktop: 3 },
    { mobile: 12, tablet: 3, desktop: 3 },
  ],
};

export const normalizePreset = (preset?: string): GridPreset =>
  preset && preset in presetSpans ? (preset as GridPreset) : "one";

export const presetColumnCount = (preset?: string): number =>
  presetSpans[normalizePreset(preset)].length;/** Falls back to a full-width column so content in an extra slot is not clipped. */
export const spanFor = (
  preset: string | undefined,
  index: number,
  overrides?: Partial<Record<GridSlotName, GridColumnSpan>>,
): Required<GridColumnSpan> => {
  const name = gridSlotNames[index];
  const base = presetSpans[normalizePreset(preset)][index] ?? { mobile: 12, tablet: 12, desktop: 12 };
  const override = name ? overrides?.[name] : undefined;

  return {
    mobile: override?.mobile ?? base.mobile ?? 12,
    tablet: override?.tablet ?? base.tablet ?? base.mobile ?? 12,
    desktop: override?.desktop ?? base.desktop ?? base.tablet ?? base.mobile ?? 12,
  };
};

export const activeColumnCount = (
  preset: string | undefined,
  slots: { column1?: unknown[]; column2?: unknown[]; column3?: unknown[]; column4?: unknown[] },
): number => {
  let count = presetColumnCount(preset);

  gridSlotNames.forEach((name, index) => {
    const content = slots[name];
    if (Array.isArray(content) && content.length > 0) {
      count = Math.max(count, index + 1);
    }
  });

  return Math.min(count, 4);
};