"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { usePuck, type Data, type PuckAction } from "@puckeditor/core";
import { activeColumnCount, normalizePreset, spanFor } from "./grid-layout";
import {
  GRID_COLUMN_COUNTS,
  GRID_SLOT_NAMES,
  applyPairSpans,
  clampColumnCount,
  columnPercent,
  defaultMergeDestination,
  findGridSectionProps,
  gridBreakpointForWidth,
  mergeSlotsForReduce,
  pairSpansAfterDrag,
  removedColumnsWithContent,
  spansAfterCountChange,
  updateGridSectionProps,
  type GridBreakpoint,
  type GridSpans,
} from "./grid-editor";
import type { GridSectionProps, GridSlotName } from "@/page-builder/types";

const BREAKPOINT_LABELS: Record<GridBreakpoint, string> = {
  mobile: "Điện thoại",
  tablet: "Máy tính bảng",
  desktop: "Máy tính",
};

type PairGeometry = {
  pairIndex: number;
  left: number;
  top: number;
  width: number;
  height: number;
  stacked: boolean;
  maxValue: number;
  leftPercent: number;
  rightPercent: number;
};

type PendingReduce = {
  to: number;
  destinations: Partial<Record<GridSlotName, GridSlotName>>;
  removed: GridSlotName[];
};

export type GridEditorControlsProps = {
  gridId?: string;
  preset?: string;
  spans?: GridSpans;
  count: number;
};

const gridOf = (root: HTMLElement | null): HTMLElement | null =>
  root?.parentElement?.querySelector<HTMLElement>(".puck-grid") ?? null;

export default function GridEditorControls({ gridId, preset, spans, count }: GridEditorControlsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const puck = usePuck();
  const dispatch = puck?.dispatch as ((action: PuckAction) => void) | undefined;
  const data = (puck?.appState?.data ?? null) as Data | null;
  const [breakpoint, setBreakpoint] = useState<GridBreakpoint>("desktop");
  const [geometry, setGeometry] = useState<{ box: { left: number; top: number; width: number; height: number }; pairs: PairGeometry[] } | null>(null);
  const [pending, setPending] = useState<PendingReduce | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const dragRef = useRef<{ pairIndex: number; frame: number | null; moved: boolean } | null>(null);
  const latestRef = useRef({ preset, spans, count });

  const columns = clampColumnCount(count);

  const measure = useCallback(() => {
    const grid = gridOf(rootRef.current);
    if (!grid) {
      return;
    }

    const gridRect = grid.getBoundingClientRect();
    const sectionRect = rootRef.current?.parentElement?.getBoundingClientRect() ?? gridRect;
    const width = gridRect.width;
    const nextBreakpoint = gridBreakpointForWidth(width);
    setBreakpoint((current) => (current === nextBreakpoint ? current : nextBreakpoint));

    const columnRects = Array.from(grid.querySelectorAll<HTMLElement>(":scope > .puck-grid-col")).map((element) => element.getBoundingClientRect());
    const pairs: PairGeometry[] = [];
    const { preset: currentPreset, spans: currentSpans, count: currentCount } = latestRef.current;
    const total = clampColumnCount(currentCount);

    for (let index = 0; index < Math.min(total - 1, columnRects.length - 1); index += 1) {
      const leftRect = columnRects[index];
      const rightRect = columnRects[index + 1];
      if (!leftRect || !rightRect) {
        continue;
      }

      const leftSpan = spanFor(normalizePreset(currentPreset), index, currentSpans)[nextBreakpoint];
      const rightSpan = spanFor(normalizePreset(currentPreset), index + 1, currentSpans)[nextBreakpoint];
      const stacked = leftSpan + rightSpan > 12;
      const top = Math.min(leftRect.top, rightRect.top) - gridRect.top;
      const bottom = Math.max(leftRect.bottom, rightRect.bottom) - gridRect.top;

      if (stacked) {
        pairs.push({
          pairIndex: index,
          left: leftRect.left - gridRect.left,
          top: (leftRect.bottom + rightRect.top) / 2 - gridRect.top,
          width: leftRect.width,
          height: 0,
          stacked: true,
          maxValue: 11,
          leftPercent: columnPercent(leftSpan),
          rightPercent: columnPercent(rightSpan),
        });
      } else {
        pairs.push({
          pairIndex: index,
          left: (leftRect.right + rightRect.left) / 2 - gridRect.left,
          top,
          width: 0,
          height: Math.max(bottom - top, 24),
          stacked: false,
          maxValue: Math.max(leftSpan + rightSpan - 1, 1),
          leftPercent: columnPercent(leftSpan),
          rightPercent: columnPercent(rightSpan),
        });
      }
    }

    const nextGeometry = {
      box: { left: gridRect.left - sectionRect.left, top: gridRect.top - sectionRect.top, width, height: gridRect.height },
      pairs,
    };
    setGeometry((previous) => (previous && JSON.stringify(previous) === JSON.stringify(nextGeometry) ? previous : nextGeometry));
  }, []);

  useLayoutEffect(() => {
    latestRef.current = { preset, spans, count };
    measure();
  });

  useEffect(() => {
    const grid = gridOf(rootRef.current);
    if (!grid || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => measure());
    observer.observe(grid);
    grid.querySelectorAll<HTMLElement>(":scope > .puck-grid-col").forEach((column) => observer.observe(column));
    return () => observer.disconnect();
  }, [measure, columns, pending, breakpoint]);

  const dispatchProps = useCallback(
    (updater: (props: GridSectionProps) => GridSectionProps, recordHistory: boolean) => {
      if (!dispatch || !gridId) {
        return;
      }
      dispatch({
        type: "setData",
        recordHistory,
        data: (previous: Data) => updateGridSectionProps(previous, gridId, updater),
      } as PuckAction);
    },
    [dispatch, gridId],
  );

  const commitPair = useCallback(
    (pairIndex: number, left: number, right: number, recordHistory: boolean) => {
      dispatchProps((current) => {
        const nextSpans = applyPairSpans(current.preset, current.spans, pairIndex, breakpoint, left, right);
        return { ...current, spans: nextSpans };
      }, recordHistory);
    },
    [breakpoint, dispatchProps],
  );

  const applyCount = useCallback(
    (toCount: number, destinations: Partial<Record<GridSlotName, GridSlotName>>) => {
      const current = findGridSectionProps(data, gridId);
      if (!current) {
        return;
      }
      const fromCount = latestRef.current.count;
      const next = spansAfterCountChange(current.preset, current.spans, fromCount, toCount);
      const slots = toCount < fromCount ? mergeSlotsForReduce(current, fromCount, toCount, destinations) : null;
      dispatchProps((props) => {
        const updated: GridSectionProps = { ...props, preset: next.preset, spans: next.spans };
        if (slots) {
          for (const name of GRID_SLOT_NAMES) {
            if (name in slots) {
              updated[name] = slots[name] as GridSectionProps[GridSlotName];
            }
          }
        }
        // resolveData does not re-run on `setData`, so keep activeColumns in
        // sync with the new count or the canvas keeps the old column count.
        updated.activeColumns = activeColumnCount(next.preset, updated);
        return updated;
      }, true);
      setPending(null);
    },
    [data, dispatchProps, gridId],
  );

  const requestCount = (rawCount: number) => {
    const nextCount = clampColumnCount(rawCount);
    const currentCount = clampColumnCount(latestRef.current.count);
    if (nextCount === currentCount) {
      return;
    }

    if (nextCount < currentCount) {
      const current = findGridSectionProps(data, gridId);
      const removed = removedColumnsWithContent((current ?? {}) as GridSectionProps, currentCount, nextCount);
      if (removed.length > 0) {
        const destinations: Partial<Record<GridSlotName, GridSlotName>> = {};
        for (const name of removed) {
          destinations[name] = defaultMergeDestination(name, nextCount);
        }
        setPending({ to: nextCount, destinations, removed });
        return;
      }
    }

    applyCount(nextCount, {});
  };

  const pairBounds = (pairIndex: number) => {
    const grid = gridOf(rootRef.current);
    const rects = grid ? Array.from(grid.querySelectorAll<HTMLElement>(":scope > .puck-grid-col")).map((el) => el.getBoundingClientRect()) : [];
    const leftRect = rects[pairIndex];
    const rightRect = rects[pairIndex + 1];
    if (!leftRect || !rightRect) {
      return null;
    }
    return { left: leftRect.left, right: rightRect.right, leftEdge: Math.min(leftRect.left, rightRect.left) };
  };

  const pairUnits = (pairIndex: number) => {
    const { preset: currentPreset, spans: currentSpans } = latestRef.current;
    return {
      left: spanFor(normalizePreset(currentPreset), pairIndex, currentSpans)[breakpoint],
      right: spanFor(normalizePreset(currentPreset), pairIndex + 1, currentSpans)[breakpoint],
    };
  };

  const onPointerDown = (pairIndex: number) => (event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { pairIndex, frame: null, moved: false };
    setDragging(pairIndex);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const bounds = pairBounds(drag.pairIndex);
    if (!bounds) {
      return;
    }
    const fraction = (event.clientX - bounds.leftEdge) / Math.max(bounds.right - bounds.leftEdge, 1);
    const { left, right } = pairUnits(drag.pairIndex);
    const next = pairSpansAfterDrag(fraction, left, right);
    drag.moved = true;
    if (drag.frame !== null) {
      cancelAnimationFrame(drag.frame);
    }
    drag.frame = requestAnimationFrame(() => {
      commitPair(drag.pairIndex, next.left, next.right, false);
    });
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    if (drag.frame !== null) {
      cancelAnimationFrame(drag.frame);
    }
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
    setDragging(null);
    if (!drag.moved) {
      return;
    }
    const { left, right } = pairUnits(drag.pairIndex);
    commitPair(drag.pairIndex, left, right, true);
  };

  const onKeyDown = (pairIndex: number) => (event: KeyboardEvent<HTMLElement>) => {
    const { left, right } = pairUnits(pairIndex);
    const total = left + right;
    const delta = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : 0;
    let next: { left: number; right: number } | null = null;

    if (delta !== 0 || event.key === "Home" || event.key === "End") {
      if (total > 12) {
        const base = event.key === "Home" ? 1 : event.key === "End" ? 11 : 6 + delta;
        next = { left: Math.min(Math.max(base, 1), 11), right: 12 - Math.min(Math.max(base, 1), 11) };
      } else {
        const base = event.key === "Home" ? 1 : event.key === "End" ? total - 1 : left + delta;
        const clamped = Math.min(Math.max(base, 1), Math.max(total - 1, 1));
        next = { left: clamped, right: total - clamped };
      }
    }

    if (!next) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    commitPair(pairIndex, next.left, next.right, true);
  };

  return (
    <div ref={rootRef} className="puck-grid-editor" data-testid="grid-editor-controls">
      <div className="puck-grid-toolbar" data-grid-toolbar>
        <span className="puck-grid-toolbar-label">Số cột</span>
        <div className="puck-grid-counts" role="group" aria-label="Số cột">
          {/* Puck's [data-puck-component] wrapper stops click bubbling natively,
              so these buttons must act in the capture phase to ever see the click. */}
          {GRID_COLUMN_COUNTS.map((option) => (
            <button
              key={option}
              type="button"
              data-grid-count={option}
              aria-pressed={columns === option}
              aria-label={`${option} cột`}
              disabled={!dispatch}
              onPointerDownCapture={(event) => event.stopPropagation()}
              onClickCapture={(event) => {
                event.stopPropagation();
                requestCount(option);
              }}
            >
              {option}
            </button>
          ))}
        </div>
        <span className="puck-grid-breakpoint" data-grid-breakpoint={breakpoint}>
          Đang chỉnh: {BREAKPOINT_LABELS[breakpoint]}
        </span>
        <span className="puck-grid-hint">Kéo vạch chia hoặc dùng phím mũi tên để đổi tỉ lệ.</span>
      </div>

      {pending ? (
        <div className="puck-grid-merge" role="dialog" aria-label="Chọn nơi chuyển nội dung" data-grid-merge>
          <p>
            Giảm còn {pending.to} cột sẽ bỏ cột có nội dung. Chọn nơi chuyển nội dung trước khi gộp:
          </p>
          {pending.removed.map((removed) => (
            <div key={removed} className="puck-grid-merge-row">
              <span>Cột {GRID_SLOT_NAMES.indexOf(removed) + 1} →</span>
              <div role="group" aria-label={`Chuyển nội dung cột ${GRID_SLOT_NAMES.indexOf(removed) + 1} tới`}>
                {GRID_SLOT_NAMES.slice(0, pending.to).map((destination) => (
                  <button
                    key={destination}
                    type="button"
                    aria-pressed={pending.destinations[removed] === destination}
                    data-merge-destination={`${removed}:${destination}`}
                    onPointerDownCapture={(event) => event.stopPropagation()}
                    onClickCapture={(event) => {
                      event.stopPropagation();
                      setPending((current) => (current ? { ...current, destinations: { ...current.destinations, [removed]: destination } } : current));
                    }}
                  >
                    Cột {GRID_SLOT_NAMES.indexOf(destination) + 1}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="puck-grid-merge-actions">
            <button
              type="button"
              data-grid-merge-confirm
              onPointerDownCapture={(event) => event.stopPropagation()}
              onClickCapture={(event) => {
                event.stopPropagation();
                applyCount(pending.to, pending.destinations);
              }}
            >
              Gộp và giảm
            </button>
            <button
              type="button"
              data-grid-merge-cancel
              onPointerDownCapture={(event) => event.stopPropagation()}
              onClickCapture={(event) => {
                event.stopPropagation();
                setPending(null);
              }}
            >
              Hủy
            </button>
          </div>
        </div>
      ) : null}

      {geometry ? (
        <div className="puck-grid-overlay" aria-hidden={false} style={{ left: geometry.box.left, top: geometry.box.top, width: geometry.box.width, height: geometry.box.height }}>
          {geometry.pairs.map((pair) => (
            <div
              key={pair.pairIndex}
              role="separator"
              tabIndex={0}
              aria-label={`Vạch chia cột ${pair.pairIndex + 1} và ${pair.pairIndex + 2}`}
              aria-orientation={pair.stacked ? "horizontal" : "vertical"}
              aria-valuemin={1}
              aria-valuemax={pair.maxValue}
              aria-valuenow={pair.leftPercent}
              aria-valuetext={`Cột ${pair.pairIndex + 1} ${pair.leftPercent}%, cột ${pair.pairIndex + 2} ${pair.rightPercent}%`}
              data-grid-divider={pair.pairIndex}
              data-grid-stacked={pair.stacked ? "true" : "false"}
              className={`puck-grid-divider ${pair.stacked ? "puck-grid-divider--stacked" : ""} ${dragging === pair.pairIndex ? "is-dragging" : ""}`}
              style={
                pair.stacked
                  ? { left: pair.left, top: pair.top, width: pair.width }
                  : { left: pair.left, top: pair.top, height: pair.height }
              }
              onPointerDownCapture={onPointerDown(pair.pairIndex)}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={onKeyDown(pair.pairIndex)}
            >
              <span className="puck-grid-divider-grip" />
              <span className="puck-grid-divider-label" data-grid-percent={pair.pairIndex}>
                {pair.leftPercent}% · {pair.rightPercent}%
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
