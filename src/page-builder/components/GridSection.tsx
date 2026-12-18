import { Fragment, type CSSProperties, type ReactNode } from "react";
import { isStickyColumn, normalizePreset, presetColumnCount, spanFor } from "./grid-layout";
import type { GridColumnSpan, GridPreset, GridSlotName, GridStickyColumn } from "@/page-builder/types";

type SlotRenderProps = {
  className?: string;
  style?: CSSProperties;
  "data-puck-column"?: string;
};

type SlotRender = (props?: SlotRenderProps) => ReactNode;

export type GridSectionRenderProps = {
  preset?: GridPreset | string;
  gap?: "none" | "sm" | "md" | "lg";
  padding?: "none" | "sm" | "md" | "lg";
  align?: "start" | "center" | "end" | "stretch";
  maxWidth?: "full" | "wide" | "normal" | "narrow";
  activeColumns?: number;
  /** Injected by Puck; used to show editor drop targets vs. render all public slots. */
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
`;
export default function GridSection({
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
  // The editor only shows the preset/active columns as drop targets. On the
  // public storefront every named slot is rendered so content written straight
  // to the API (without a computed activeColumns) is never hidden; empty
  // columns collapse through the `:empty` rule in the stylesheet below.
  const isEditing = Boolean(puck?.isEditing);
  const editingColumns = Math.min(Math.max(activeColumns ?? presetColumnCount(preset), 1), 4);
  const columns = isEditing ? editingColumns : 4;

  return (
    <section className={`mx-auto w-full ${maxWidthClass[maxWidth] ?? maxWidthClass.full}`}>
      <style>{gridStyleSheet}</style>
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