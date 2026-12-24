import { Fragment, type CSSProperties, type ReactNode } from "react";
import GridEditorControls from "./grid-editor-controls";
import { isStickyColumn, normalizePreset, presetColumnCount, spanFor } from "./grid-layout";
import type { GridColumnSpan, GridPreset, GridSlotName, GridStickyColumn } from "@/page-builder/types";

type SlotRenderProps = {
  className?: string;
  style?: CSSProperties;
  "data-puck-column"?: string;
};

type SlotRender = (props?: SlotRenderProps) => ReactNode;

export type GridSectionRenderProps = {
  id?: string;
  preset?: GridPreset | string;
  gap?: "none" | "sm" | "md" | "lg";
  padding?: "none" | "sm" | "md" | "lg";
  align?: "start" | "center" | "end" | "stretch";
  maxWidth?: "full" | "wide" | "normal" | "narrow";
  activeColumns?: number;
  puck?: { isEditing?: boolean };
  spans?: Partial<Record<GridSlotName, GridColumnSpan>>;
  stickyColumn?: GridStickyColumn;
  column1?: SlotRender;
  column2?: SlotRender;
  column3?: SlotRender;
  column4?: SlotRender;
};

const gapClass: Record<string, string> = {
  none: "gap-0",
  sm: "puck-grid-gap-sm",
  md: "puck-grid-gap-md",
  lg: "puck-grid-gap-lg",
};

const paddingClass: Record<string, string> = {
  none: "p-0",
  sm: "p-3",
  md: "p-5",
  lg: "p-8",
};

const maxWidthClass: Record<string, string> = {
  full: "max-w-none",
  wide: "max-w-6xl",
  normal: "max-w-4xl",
  narrow: "max-w-2xl",
};

const alignClass: Record<string, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
};

const gridStyleSheet = `
/* The grid is its own inline-size container so breakpoints follow the actual
   canvas/storefront width. */
.puck-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); container-type: inline-size; }
.puck-grid.puck-grid-gap-sm { row-gap: 0.75rem; column-gap: min(0.75rem, 4%); }
.puck-grid.puck-grid-gap-md { row-gap: 1.25rem; column-gap: min(1.25rem, 4%); }
.puck-grid.puck-grid-gap-lg { row-gap: 2rem; column-gap: min(2rem, 4%); }
.puck-grid > .puck-grid-col { grid-column: span var(--puck-col-mobile, 12); min-width: 0; position: relative; overflow-wrap: anywhere; }
/* Empty slots collapse only on the storefront; editor slots stay droppable. */
.puck-grid:not(.puck-grid--editing) > .puck-grid-col:empty { display: none; }
.puck-grid--editing > .puck-grid-col:empty {
  min-height: 8rem;
  border-radius: 0.5rem;
  background: var(--puck-slot-color-bg, var(--puck-color-selection-bg, color-mix(in srgb, currentColor 8%, transparent)));
  outline: var(--puck-border-width-focus, 2px) dashed var(--puck-slot-color-border, var(--puck-color-selection-border, currentColor));
  outline-offset: -2px;
}
.puck-grid--editing > .puck-grid-col:empty::before {
  content: "Thả khối vào cột " attr(data-puck-column);
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem;
  text-align: center;
  font-size: 0.75rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: var(--puck-color-text-muted, currentColor);
  pointer-events: none;
}
@container (min-width: 640px) {
  .puck-grid > .puck-grid-col { grid-column: span var(--puck-col-tablet, var(--puck-col-mobile, 12)); }
}
@container (min-width: 1024px) {
  .puck-grid > .puck-grid-col { grid-column: span var(--puck-col-desktop, var(--puck-col-tablet, var(--puck-col-mobile, 12))); }
  .puck-grid > .puck-grid-col--sticky { position: sticky; top: 1.5rem; align-self: start; }
}
/* Editor-only grid UX: column count, merge chooser and draggable dividers. */
.puck-grid--editing { position: relative; }
/* Puck disables pointer events on canvas content ([data-puck-component] *),
   so the grid controls must explicitly opt back in to stay interactive. */
.puck-grid-editor .puck-grid-toolbar, .puck-grid-editor .puck-grid-toolbar *,
.puck-grid-editor .puck-grid-merge, .puck-grid-editor .puck-grid-merge * { pointer-events: auto; }
.puck-grid-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; padding: 0.375rem 0.5rem; border-radius: 0.5rem; background: var(--puck-color-surface, color-mix(in srgb, currentColor 6%, transparent)); color: var(--puck-color-text, CanvasText); font-size: 0.75rem; line-height: 1.25rem; cursor: default; }
.puck-grid-toolbar-label { font-weight: 600; }
.puck-grid-counts { display: inline-flex; gap: 0.25rem; }
.puck-grid-counts button, .puck-grid-merge button { min-width: 1.75rem; padding: 0.125rem 0.5rem; border: 1px solid var(--puck-color-border, color-mix(in srgb, currentColor 25%, transparent)); border-radius: 0.375rem; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.puck-grid-counts button[aria-pressed="true"], .puck-grid-merge button[aria-pressed="true"] { background: var(--puck-color-selection-border, #1d4ed8); border-color: transparent; color: #fff; font-weight: 600; }
.puck-grid-breakpoint { font-weight: 600; }
.puck-grid-hint { opacity: 0.75; }
.puck-grid-merge { display: grid; gap: 0.375rem; margin-bottom: 0.5rem; padding: 0.5rem 0.625rem; border: 1px solid var(--puck-color-border, color-mix(in srgb, currentColor 25%, transparent)); border-radius: 0.5rem; background: var(--puck-color-surface, Canvas); color: var(--puck-color-text, CanvasText); font-size: 0.75rem; line-height: 1.25rem; }
.puck-grid-merge-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.375rem; }
.puck-grid-merge-row > div { display: inline-flex; gap: 0.25rem; }
.puck-grid-merge-actions { display: flex; gap: 0.375rem; }
.puck-grid-overlay { position: absolute; z-index: 20; pointer-events: none; }
.puck-grid-divider { position: absolute; display: flex; align-items: center; justify-content: center; pointer-events: auto; touch-action: none; user-select: none; cursor: col-resize; outline: none; border-radius: 999px; }
.puck-grid-divider:not(.puck-grid-divider--stacked) { width: 1.25rem; margin-left: -0.625rem; }
.puck-grid-divider--stacked { height: 1.25rem; margin-top: -0.625rem; cursor: ew-resize; }
.puck-grid-divider-grip { position: absolute; border-radius: 999px; background: var(--puck-color-selection-border, #1d4ed8); opacity: 0.5; transition: opacity 0.12s ease; }
.puck-grid-divider:not(.puck-grid-divider--stacked) .puck-grid-divider-grip { width: 3px; height: 100%; }
.puck-grid-divider--stacked .puck-grid-divider-grip { width: 100%; height: 3px; }
.puck-grid-divider:hover .puck-grid-divider-grip, .puck-grid-divider:focus-visible .puck-grid-divider-grip, .puck-grid-divider.is-dragging .puck-grid-divider-grip { opacity: 1; }
.puck-grid-divider:focus-visible { box-shadow: 0 0 0 2px var(--puck-color-selection-border, #1d4ed8); }
.puck-grid-divider-label { position: absolute; padding: 0.0625rem 0.25rem; border: 1px solid var(--puck-color-border, color-mix(in srgb, currentColor 25%, transparent)); border-radius: 0.25rem; background: var(--puck-color-surface, Canvas); color: var(--puck-color-text, CanvasText); font-size: 0.625rem; line-height: 0.875rem; white-space: nowrap; pointer-events: none; opacity: 0.75; }
.puck-grid-divider:not(.puck-grid-divider--stacked) .puck-grid-divider-label { top: 0.25rem; left: 50%; transform: translateX(-50%); }
.puck-grid-divider--stacked .puck-grid-divider-label { left: 0.5rem; top: 50%; transform: translateY(-50%); }
.puck-grid-divider:hover .puck-grid-divider-label, .puck-grid-divider:focus-visible .puck-grid-divider-label, .puck-grid-divider.is-dragging .puck-grid-divider-label { opacity: 1; font-weight: 600; }
`;
export default function GridSection({
  id,
  preset,
  gap = "md",
  padding = "none",
  align = "stretch",
  maxWidth = "full",
  activeColumns,
  puck,
  spans,
  stickyColumn,
  column1,
  column2,
  column3,
  column4,
}: GridSectionRenderProps) {
  const renderers = [column1, column2, column3, column4];
  const isEditing = Boolean(puck?.isEditing);
  const editingColumns = Math.min(Math.max(activeColumns ?? presetColumnCount(preset), 1), 4);
  const columns = isEditing ? editingColumns : 4;

  return (
    <section className={`mx-auto w-full ${isEditing ? "relative" : ""} ${maxWidthClass[maxWidth] ?? maxWidthClass.full}`}>
      <style>{gridStyleSheet}</style>
      {isEditing ? (
        <GridEditorControls gridId={id} preset={preset} spans={spans} count={editingColumns} />
      ) : null}
      <div
        className={`puck-grid ${isEditing ? "puck-grid--editing" : ""} ${gapClass[gap] ?? gapClass.md} ${paddingClass[padding] ?? paddingClass.none} ${alignClass[align] ?? alignClass.stretch}`}
      >
        {renderers.slice(0, columns).map((render, index) => {
          if (!render) {
            return null;
          }

          const span = spanFor(normalizePreset(preset), index, spans);
          const sticky = isStickyColumn(stickyColumn, index);
          const style = {
            "--puck-col-mobile": span.mobile,
            "--puck-col-tablet": span.tablet,
            "--puck-col-desktop": span.desktop,
          } as CSSProperties;

          return (
            <Fragment key={index}>
              {render({
                className: sticky ? "puck-grid-col puck-grid-col--sticky" : "puck-grid-col",
                style,
                "data-puck-column": String(index + 1),
              })}
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}