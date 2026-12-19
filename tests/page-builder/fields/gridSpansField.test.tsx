import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GridSpansField, { GridColumnSpanField } from "@/page-builder/fields/gridSpansField";

afterEach(cleanup);

describe("GridSpansField", () => {
  it("renders four column rows for three Vietnamese breakpoints", () => {
    render(<GridSpansField onChange={vi.fn()} />);

    expect(screen.getAllByRole("spinbutton")).toHaveLength(12);
    expect(screen.getByText("Điện thoại")).toBeTruthy();
    expect(screen.getByText("Máy tính bảng")).toBeTruthy();
    expect(screen.getByText("Máy tính")).toBeTruthy();
    expect(screen.getByLabelText("Cột 1 Điện thoại")).toBeTruthy();
    expect(screen.getByLabelText("Cột 4 Máy tính")).toBeTruthy();
  });

  it("updates one breakpoint while preserving other columns and spans", () => {
    const onChange = vi.fn();
    render(
      <GridSpansField
        value={{ column1: { desktop: 4 }, column2: { desktop: 8 } }}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Cột 1 Điện thoại"), { target: { value: "6" } });

    expect(onChange).toHaveBeenLastCalledWith({
      column1: { desktop: 4, mobile: 6 },
      column2: { desktop: 8 },
    });
  });

  it("clamps spans to the 12-track grid", () => {
    const onChange = vi.fn();
    render(<GridSpansField value={{}} onChange={onChange} />);

    const desktop = screen.getByLabelText("Cột 2 Máy tính");
    fireEvent.change(desktop, { target: { value: "0" } });
    expect(onChange).toHaveBeenLastCalledWith({ column2: { desktop: 1 } });

    fireEvent.change(desktop, { target: { value: "13" } });
    expect(onChange).toHaveBeenLastCalledWith({ column2: { desktop: 12 } });
  });

  it("clears breakpoints and empty column overrides", () => {
    const onChange = vi.fn();
    const first = render(
      <GridSpansField value={{ column1: { mobile: 6, desktop: 4 } }} onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText("Cột 1 Điện thoại"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ column1: { desktop: 4 } });
    first.unmount();

    render(<GridSpansField value={{ column1: { desktop: 4 } }} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Cột 1 Máy tính"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it("disables inputs when read-only", () => {
    render(<GridSpansField value={{ column1: { desktop: 4 } }} onChange={vi.fn()} readOnly />);

    const inputs = screen.getAllByRole("spinbutton") as HTMLInputElement[];
    expect(inputs.every((input) => input.disabled)).toBe(true);
  });
});

describe("GridColumnSpanField", () => {
  it("edits one column across Vietnamese breakpoints and preserves its other spans", () => {
    const onChange = vi.fn();
    render(
      <GridColumnSpanField
        label="Cột 2"
        value={{ mobile: 6, desktop: 8 }}
        onChange={onChange}
      />,
    );

    expect(screen.getByText("Cột 2")).toBeTruthy();
    expect(screen.getAllByRole("spinbutton")).toHaveLength(3);

    fireEvent.change(screen.getByLabelText("Cột 2 Máy tính bảng"), { target: { value: "4" } });
    expect(onChange).toHaveBeenLastCalledWith({ mobile: 6, tablet: 4, desktop: 8 });
  });

  it("clamps values and removes only cleared breakpoints", () => {
    const onChange = vi.fn();
    render(
      <GridColumnSpanField
        label="Cột 1"
        value={{ mobile: 6, desktop: 4 }}
        onChange={onChange}
      />,
    );

    const desktop = screen.getByLabelText("Cột 1 Máy tính");
    fireEvent.change(desktop, { target: { value: "0" } });
    expect(onChange).toHaveBeenLastCalledWith({ mobile: 6, desktop: 1 });

    fireEvent.change(desktop, { target: { value: "13" } });
    expect(onChange).toHaveBeenLastCalledWith({ mobile: 6, desktop: 12 });

    fireEvent.change(desktop, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ mobile: 6 });
  });

  it("returns undefined when the last breakpoint is cleared", () => {
    const onChange = vi.fn();
    render(<GridColumnSpanField label="Cột 1" value={{ desktop: 4 }} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Cột 1 Máy tính"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it("disables inputs when read-only", () => {
    render(
      <GridColumnSpanField
        label="Cột 1"
        value={{ desktop: 4 }}
        onChange={vi.fn()}
        readOnly
      />,
    );

    const inputs = screen.getAllByRole("spinbutton") as HTMLInputElement[];
    expect(inputs.every((input) => input.disabled)).toBe(true);
  });
});
