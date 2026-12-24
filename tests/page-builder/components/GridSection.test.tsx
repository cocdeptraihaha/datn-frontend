import type { CSSProperties } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GridSection from "@/page-builder/components/GridSection";

vi.mock("@puckeditor/core", () => ({
  usePuck: () => ({
    dispatch: () => {},
    appState: { data: { content: [], root: { props: {} } } },
  }),
}));

type SlotProps = {
  className?: string;
  style?: CSSProperties;
  "data-puck-column"?: string;
};

const slot = (label: string) => {
  const Slot = (props?: SlotProps) => (
    <div
      className={props?.className}
      style={props?.style}
      data-slot={label}
      data-puck-column={props?.["data-puck-column"]}
    >
      {label}
    </div>
  );
  Slot.displayName = `Slot-`;
  return Slot;
};

const emptySlot = () => {
  const Slot = (props?: SlotProps) => (
    <div
      className={props?.className}
      style={props?.style}
      data-puck-column={props?.["data-puck-column"]}
    />
  );
  Slot.displayName = "EmptySlot";
  return Slot;
};

describe("GridSection", () => {
  afterEach(() => cleanup());

  it("renders every named slot on the storefront when activeColumns is missing", () => {
    render(
      <GridSection
        preset="one"
        column1={slot("mot")}
        column3={slot("ba")}
      />,
    );

    expect(screen.getByText("ba")).toBeTruthy();
    expect(document.querySelector(".puck-grid")?.className).not.toContain("puck-grid--editing");
    expect(document.querySelector("style")?.textContent).toContain("@container (min-width: 640px)");
    expect(document.querySelector("style")?.textContent).toContain("@container (min-width: 1024px)");
  });

  it("keeps the editor to preset/active columns and still shows populated extras", () => {
    const { rerender } = render(
      <GridSection
        preset="halves"
        puck={{ isEditing: true }}
        column1={slot("mot")}
        column2={slot("hai")}
        column3={slot("ba")}
      />,
    );

    expect(screen.queryByText("ba")).toBeNull();
    expect(document.querySelector(".puck-grid")?.className).toContain("puck-grid--editing");

    rerender(
      <GridSection
        preset="halves"
        activeColumns={3}
        puck={{ isEditing: true }}
        column1={slot("mot")}
        column2={slot("hai")}
        column3={slot("ba")}
      />,
    );
    expect(screen.getByText("ba")).toBeTruthy();
  });

  it("uses the 12-track mobile span for preset columns", () => {
    render(<GridSection preset="halves" column1={slot("mot")} />);

    const column = screen.getByText("mot");
    expect(column.style.getPropertyValue("--puck-col-mobile")).toBe("12");
    expect(column.style.getPropertyValue("--puck-col-desktop")).toBe("6");
  });

  it("renders 1-4 editor drop targets matching the preset and labels them in Vietnamese", () => {
    const callbacks = [slot("mot"), slot("hai"), slot("ba"), slot("bon")];
    const expected: Array<[string, number]> = [
      ["one", 1],
      ["halves", 2],
      ["thirds", 3],
      ["quarters", 4],
    ];

    for (const [preset, count] of expected) {
      const { unmount } = render(
        <GridSection
          preset={preset}
          puck={{ isEditing: true }}
          column1={callbacks[0]}
          column2={callbacks[1]}
          column3={callbacks[2]}
          column4={callbacks[3]}
        />,
      );

      const columns = document.querySelectorAll(".puck-grid-col");
      expect(columns).toHaveLength(count);
      expect(columns[0]?.getAttribute("data-puck-column")).toBe("1");
      expect(columns[count - 1]?.getAttribute("data-puck-column")).toBe(String(count));
      unmount();
    }
  });

  it("shows obvious empty drop targets only in the editor", () => {
    const { unmount } = render(
      <GridSection
        preset="halves"
        puck={{ isEditing: true }}
        column1={emptySlot()}
        column2={emptySlot()}
      />,
    );

    const css = document.querySelector("style")?.textContent ?? "";
    expect(css).toContain(".puck-grid--editing > .puck-grid-col:empty::before");
    expect(css).toContain('content: "Thả khối vào cột " attr(data-puck-column)');
    expect(css).toContain(".puck-grid:not(.puck-grid--editing) > .puck-grid-col:empty { display: none; }");
    expect(document.querySelectorAll(".puck-grid-col:empty")).toHaveLength(2);
    unmount();

    render(
      <GridSection
        preset="halves"
        column1={emptySlot()}
        column2={emptySlot()}
        column3={emptySlot()}
        column4={emptySlot()}
      />,
    );

    const grid = document.querySelector(".puck-grid");
    expect(grid?.className).not.toContain("puck-grid--editing");
    expect(document.querySelectorAll(".puck-grid-col:empty")).toHaveLength(4);
  });

  it("applies per-breakpoint width overrides and keeps mobile single-column defaults", () => {
    render(
      <GridSection
        preset="halves"
        spans={{
          column1: { mobile: 6, tablet: 12, desktop: 4 },
          column2: { mobile: 6, desktop: 8 },
        }}
        column1={slot("mot")}
        column2={slot("hai")}
      />,
    );

    const first = screen.getByText("mot");
    const second = screen.getByText("hai");

    expect(first.style.getPropertyValue("--puck-col-mobile")).toBe("6");
    expect(first.style.getPropertyValue("--puck-col-tablet")).toBe("12");
    expect(first.style.getPropertyValue("--puck-col-desktop")).toBe("4");
    expect(second.style.getPropertyValue("--puck-col-mobile")).toBe("6");
    expect(second.style.getPropertyValue("--puck-col-tablet")).toBe("6");
    expect(second.style.getPropertyValue("--puck-col-desktop")).toBe("8");
  });

  it("sticks only column 2 on desktop and leaves mobile unaffected", () => {
    render(
      <GridSection
        preset="halves"
        stickyColumn="column2"
        column1={slot("mot")}
        column2={slot("hai")}
      />,
    );

    expect(screen.getByText("mot").className).not.toContain("puck-grid-col--sticky");
    expect(screen.getByText("hai").className).toContain("puck-grid-col--sticky");
    expect(screen.getByText("hai").style.getPropertyValue("--puck-col-mobile")).toBe("12");

    const css = document.querySelector("style")?.textContent ?? "";
    const desktop = css.indexOf("@container (min-width: 1024px)");
    const sticky = css.indexOf(".puck-grid > .puck-grid-col--sticky");
    expect(desktop).toBeGreaterThan(-1);
    expect(sticky).toBeGreaterThan(desktop);
    expect(css).toContain("position: sticky");
  });

  it("renders count and divider editor controls only while editing and keeps the storefront free of them", () => {
    const makeRect = (left: number, top: number, width: number, height: number) => ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    });
    let columnIndex = 0;
    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("puck-grid")) {
        return makeRect(0, 0, 1280, 400) as DOMRect;
      }
      if (this.classList.contains("puck-grid-col")) {
        const index = columnIndex % 2;
        columnIndex += 1;
        return makeRect(index * 650, 0, 630, 400) as DOMRect;
      }
      return makeRect(0, 0, 1280, 460) as DOMRect;
    });
    const { unmount } = render(
      <GridSection
        id="grid-1"
        preset="halves"
        puck={{ isEditing: true }}
        column1={slot("mot")}
        column2={slot("hai")}
      />,
    );

    expect(screen.getByTestId("grid-editor-controls")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /cột$/ })).toHaveLength(4);
    const dividers = document.querySelectorAll("[data-grid-divider]");
    expect(dividers).toHaveLength(1);
    expect(dividers[0]?.getAttribute("role")).toBe("separator");
    expect(dividers[0]?.getAttribute("aria-valuetext")).toContain("50%");
    expect(document.querySelector("[data-grid-percent='0']")?.textContent).toContain("50% · 50%");
    expect(document.querySelector(".puck-grid-toolbar")?.textContent).toContain("Số cột");
    unmount();

    render(<GridSection preset="halves" column1={slot("mot")} column2={slot("hai")} />);
    expect(screen.queryByTestId("grid-editor-controls")).toBeNull();
    expect(document.querySelectorAll("[data-grid-divider]")).toHaveLength(0);
    rectSpy.mockRestore();
  });

  it("does not mark any column sticky without stickyColumn", () => {
    render(
      <GridSection preset="halves" column1={slot("mot")} column2={slot("hai")} />,
    );

    expect(document.querySelectorAll(".puck-grid-col--sticky")).toHaveLength(0);
  });
});