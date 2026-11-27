import { Fragment, type CSSProperties, type ReactNode } from "react";
import { normalizePreset, presetColumnCount, spanFor } from "./grid-layout";
import type { GridColumnSpan, GridPreset, GridSlotName } from "@/page-builder/types";

type SlotRender = (props?: { className?: string; style?: CSSProperties }) => ReactNode;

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
  column1?: SlotRender;
  column2?: SlotRender;
  column3?: SlotRender;
  column4?: SlotRender;
};

const gapClass: Record<string, string> = {
  none: "gap-0",
  sm: "gap-3",
  md: "gap-5",
  lg: "gap-8",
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
   canvas/storefront width (Puck previews run with iframe disabled). */
.puck-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); container-type: inline-size; }
.puck-grid > .puck-grid-col { grid-column: span var(--puck-col-mobile, 12); min-width: 0; }
/* Empty slots collapse only on the storefront; editor slots stay droppable. */
.puck-grid:not(.puck-grid--editing) > .puck-grid-col:empty { display: none; }
@container (min-width: 640px) {
  .puck-grid > .puck-grid-col { grid-column: span var(--puck-col-tablet, var(--puck-col-mobile, 12)); }
}
@container (min-width: 1024px) {
  .puck-grid > .puck-grid-col { grid-column: span var(--puck-col-desktop, var(--puck-col-tablet, var(--puck-col-mobile, 12))); }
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
          const style = {
            "--puck-col-mobile": span.mobile,
            "--puck-col-tablet": span.tablet,
            "--puck-col-desktop": span.desktop,
          } as CSSProperties;

          return (
            <Fragment key={index}>
              {render({ className: "puck-grid-col", style })}
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}