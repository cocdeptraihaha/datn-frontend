import type { CSSProperties } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import GridSection from "./GridSection";

type SlotProps = { className?: string; style?: CSSProperties };

const slot = (label: string) => {
  const Slot = (props?: SlotProps) => (
    <div className={props?.className} style={props?.style} data-slot={label}>
      {label}
    </div>
  );
  Slot.displayName = `Slot-`;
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

    // API-written payloads may skip activeColumns; slot 3 must still render.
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
});