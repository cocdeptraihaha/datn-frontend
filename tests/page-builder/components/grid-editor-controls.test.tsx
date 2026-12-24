import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Data, PuckAction } from "@puckeditor/core";
import GridSection from "@/page-builder/components/GridSection";
import { activeColumnCount } from "@/page-builder/components/grid-layout";
import { findGridSectionProps } from "@/page-builder/components/grid-editor";

const puckStore = vi.hoisted(() => ({
  data: null as Data | null,
  dispatch: (() => {}) as (action: PuckAction) => void,
}));

vi.mock("@puckeditor/core", () => ({
  usePuck: () => ({ dispatch: puckStore.dispatch, appState: { data: puckStore.data } }),
}));

const card = (id: string) => ({ type: "IconCard", props: { id, title: id } });

const initialData = () =>
  ({
    content: [
      {
        type: "GridSection",
        props: {
          id: "grid-1",
          preset: "halves",
          gap: "md",
          column1: [card("a")],
          column2: [card("b")],
          column3: [],
          column4: [],
        },
      },
    ],
    root: { props: { title: "Trang" } },
    zones: {},
  }) as unknown as Data;

const makeRect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

function Slot({ items, renderProps }: { items: Array<{ props: { id: string } }>; renderProps?: { className?: string; style?: CSSProperties; "data-puck-column"?: string } }) {
  return (
    <div className={renderProps?.className} style={renderProps?.style} data-puck-column={renderProps?.["data-puck-column"]} data-slot>
      {items.map((item) => (
        <span key={item.props.id}>{item.props.id}</span>
      ))}
    </div>
  );
}

function Harness({ initialData, onData }: { initialData: Data; onData: (data: Data) => void }): ReactNode {
  const [data, setData] = useState(initialData);
  const dataRef = useRef(data);
  const onDataRef = useRef(onData);

  useEffect(() => {
    dataRef.current = data;
    onDataRef.current = onData;
    puckStore.data = data;
    puckStore.dispatch = (action: PuckAction) => {
      if (action.type !== "setData") {
        return;
      }
      const patch = (action as { data: Partial<Data> | ((previous: Data) => Partial<Data>) }).data;
      const current = dataRef.current;
      const resolved = typeof patch === "function" ? patch(current) : patch;
      const next = { ...current, ...resolved } as Data;
      dataRef.current = next;
      onDataRef.current(next);
      setData(next);
    };
  });

  const grid = findGridSectionProps(data, "grid-1") ?? {};
  const slots = [grid.column1 ?? [], grid.column2 ?? [], grid.column3 ?? [], grid.column4 ?? []];
  const renderSlot = (index: number) =>
    function GridSlot(renderProps?: { className?: string; style?: CSSProperties; "data-puck-column"?: string }) {
      return <Slot items={slots[index] as Array<{ props: { id: string } }>} renderProps={renderProps} />;
    };

  return (
    <GridSection
      id="grid-1"
      preset={grid.preset}
      spans={grid.spans}
      activeColumns={activeColumnCount(grid.preset, grid)}
      puck={{ isEditing: true }}
      column1={renderSlot(0)}
      column2={renderSlot(1)}
      column3={renderSlot(2)}
      column4={renderSlot(3)}
    />
  );
}

function renderEditor(initial = initialData()) {
  const state = { data: initial };
  render(<Harness initialData={initial} onData={(next) => { state.data = next; }} />);
  return state;
}

const gridProps = (data: Data) => findGridSectionProps(data, "grid-1");

describe("GridEditorControls", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("changes the column count with equal spans and no dialog when removed columns are empty", () => {
    const state = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "3 cột" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    const props = gridProps(state.data);
    expect(props?.preset).toBe("thirds");
    expect(props?.spans).toBeUndefined();
    expect(document.querySelectorAll(".puck-grid > .puck-grid-col")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "3 cột" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("asks for a destination before merging removed content and preserves block ids and order", () => {
    const data = initialData();
    (data.content[0]!.props as Record<string, unknown>).preset = "quarters";
    (data.content[0]!.props as Record<string, unknown>).column3 = [card("c1"), card("c2")];
    const state = renderEditor(data);

    fireEvent.click(screen.getByRole("button", { name: "2 cột" }));

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(gridProps(state.data)?.preset).toBe("quarters");

    fireEvent.click(document.querySelector("[data-merge-destination='column3:column1']")!);
    fireEvent.click(screen.getByRole("button", { name: "Gộp và giảm" }));

    const props = gridProps(state.data);
    expect(props?.preset).toBe("halves");
    expect(props?.column1?.map((block) => block.props.id)).toEqual(["a", "c1", "c2"]);
    expect(props?.column2?.map((block) => block.props.id)).toEqual(["b"]);
    expect(props?.column3).toEqual([]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cancels a reduce without moving content", () => {
    const data = initialData();
    (data.content[0]!.props as Record<string, unknown>).preset = "thirds";
    (data.content[0]!.props as Record<string, unknown>).column3 = [card("c1")];
    const state = renderEditor(data);

    fireEvent.click(screen.getByRole("button", { name: "2 cột" }));
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(gridProps(state.data)?.preset).toBe("thirds");
    expect(gridProps(state.data)?.column3?.map((block) => block.props.id)).toEqual(["c1"]);
  });

  it("resizes an adjacent pair from the keyboard and exposes percents", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("puck-grid")) {
        return makeRect(0, 0, 1280, 400);
      }
      if (this.classList.contains("puck-grid-col")) {
        return this.getAttribute("data-puck-column") === "1" ? makeRect(0, 0, 620, 400) : makeRect(640, 0, 640, 400);
      }
      return makeRect(0, 0, 1280, 440);
    });
    const state = renderEditor();
    const divider = document.querySelector("[data-grid-divider='0']") as HTMLElement;
    expect(divider.getAttribute("aria-valuenow")).toBe("50");

    fireEvent.keyDown(divider, { key: "ArrowRight" });

    const props = gridProps(state.data);
    expect(props?.spans).toEqual({ column1: { desktop: 7 }, column2: { desktop: 5 } });
    expect(document.querySelector("[data-grid-percent='0']")?.textContent).toContain("58% · 42%");
  });

  it("keeps breakpoints independent: dragging on tablet does not touch desktop spans", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("puck-grid")) {
        return makeRect(0, 0, 768, 400);
      }
      if (this.classList.contains("puck-grid-col")) {
        return this.getAttribute("data-puck-column") === "1" ? makeRect(0, 0, 360, 400) : makeRect(384, 0, 384, 400);
      }
      return makeRect(0, 0, 768, 440);
    });
    const state = renderEditor();
    const divider = document.querySelector("[data-grid-divider='0']") as HTMLElement;
    fireEvent.keyDown(divider, { key: "ArrowLeft" });
    expect(gridProps(state.data)?.spans).toEqual({ column1: { tablet: 5 }, column2: { tablet: 7 } });
  });
});
