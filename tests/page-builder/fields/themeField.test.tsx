import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ThemeField, { readableInkFor } from "@/page-builder/fields/themeField";
import { contrastRatio, themeKeyLabels, themeKeys } from "@/page-builder/theme";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const swatchLabelFor = (container: HTMLElement, input: HTMLElement) => {
  const label = Array.from(container.querySelectorAll("label")).find(
    (candidate) => candidate.htmlFor === input.id,
  );
  if (!label) throw new Error("swatch label not found");
  return label;
};

describe("theme field swatches", () => {
  it("chooses black or white swatch ink with at least 4.5 contrast", () => {
    const colors = [
      "#ffffff",
      "#000000",
      "#2563eb",
      "#d97706",
      "#f7f8fa",
      "#0f172a",
      "#777777",
      "#808080",
      "#767676",
      "#6b7280",
    ];

    for (const background of colors) {
      const ink = readableInkFor(background);
      expect(["#000000", "#ffffff"]).toContain(ink);
      expect(contrastRatio(background, ink)).toBeGreaterThanOrEqual(4.5);
    }

    expect(readableInkFor("#ffffff")).toBe("#000000");
    expect(readableInkFor("#000000")).toBe("#ffffff");
    expect(readableInkFor("not-a-color")).toBe("#000000");
  });

  it("renders one full-width row per color with the Vietnamese name inside the filled swatch", () => {
    const { container } = render(
      <ThemeField value={{ primary: "#ffffff", accent: "#000000" }} onChange={vi.fn()} />,
    );

    const list = container.querySelector("div.grid.grid-cols-1");
    expect(list).not.toBeNull();
    expect(list?.children).toHaveLength(themeKeys.length);
    expect(list?.className).not.toContain("grid-cols-2");

    const labels = Array.from(container.querySelectorAll("label"));
    expect(labels.map((label) => label.textContent)).toEqual(
      themeKeys.map((key) => themeKeyLabels[key]),
    );
    labels.forEach((label) => {
      expect(label.className).toContain("w-full");
      expect(label.className).toContain("min-h-12");
      expect(label.className).toContain("peer-focus-visible:ring-2");
      expect(label.className).toContain("--app-focus");
      expect(label.className).toContain("--app-border");
    });

    const primaryInput = screen.getByLabelText("Chọn Màu thương hiệu");
    const primaryLabel = swatchLabelFor(container, primaryInput);
    expect(primaryLabel.style.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(primaryLabel.style.color).toBe("rgb(0, 0, 0)");

    const accentInput = screen.getByLabelText("Chọn Màu nhấn");
    const accentLabel = swatchLabelFor(container, accentInput);
    expect(accentLabel.style.backgroundColor).toBe("rgb(0, 0, 0)");
    expect(accentLabel.style.color).toBe("rgb(255, 255, 255)");

    const hexInput = screen.getByLabelText("Mã HEX Màu thương hiệu");
    expect(hexInput.className).toContain("w-full");
    expect(hexInput.className).toContain("min-w-0");
    expect(hexInput.className).toContain("focus-visible:ring-2");
    expect(hexInput.className).toContain("--app-card-foreground");
    expect(hexInput.className).toContain("--app-focus");

    const reset = screen.getByLabelText("Đặt lại Màu thương hiệu");
    expect(reset.className).toContain("focus-visible:ring-2");
    expect(reset.className).toContain("--app-card");
    expect(reset.className).toContain("--app-border");
  });

  it("associates the whole swatch label with the native picker and reports color changes", () => {
    const onChange = vi.fn();
    const { container } = render(<ThemeField onChange={onChange} />);
    const input = screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement;
    const label = swatchLabelFor(container, input);

    expect(input.type).toBe("color");
    expect(input.tabIndex).not.toBe(-1);
    expect(label.htmlFor).toBe(input.id);
    expect(label.control).toBe(input);

    fireEvent.change(input, { target: { value: "#abcdef" } });
    expect(onChange).toHaveBeenLastCalledWith({ primary: "#ABCDEF" });
  });

  it("keeps the HEX field editable with validation", () => {
    const onChange = vi.fn();
    render(<ThemeField value={{ primary: "#123456" }} onChange={onChange} />);
    const hex = screen.getByLabelText("Mã HEX Màu thương hiệu") as HTMLInputElement;

    fireEvent.change(hex, { target: { value: "#12" } });
    expect(hex.getAttribute("aria-invalid")).toBe("true");
    expect(hex.className).toContain("--app-danger");
    expect(screen.getByText("Mã màu phải có dạng #RRGGBB.").className).toContain("--app-danger");

    fireEvent.change(hex, { target: { value: "#a1b2c3" } });
    expect(hex.getAttribute("aria-invalid")).not.toBe("true");
    expect(onChange).toHaveBeenLastCalledWith({ primary: "#A1B2C3" });
  });

  it("resets one color or the whole palette and disables unavailable resets", () => {
    const onChange = vi.fn();
    render(
      <ThemeField value={{ primary: "#123456", accent: "#654321" }} onChange={onChange} />,
    );

    fireEvent.click(screen.getByLabelText("Đặt lại Màu thương hiệu"));
    expect(onChange).toHaveBeenLastCalledWith({ accent: "#654321" });

    fireEvent.click(screen.getByRole("button", { name: "Khôi phục mặc định" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);

    expect((screen.getByLabelText("Đặt lại Nền trang") as HTMLButtonElement).disabled).toBe(true);
  });

  it("disables picker, HEX and reset controls when read only", () => {
    render(<ThemeField value={{ primary: "#123456" }} onChange={vi.fn()} readOnly />);

    expect((screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Mã HEX Màu thương hiệu") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Đặt lại Màu thương hiệu") as HTMLButtonElement).disabled).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Khôi phục mặc định" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("keeps rendering contrast warnings", () => {
    render(
      <ThemeField value={{ foreground: "#ffffff", background: "#ffffff" }} onChange={vi.fn()} />,
    );

    expect(screen.getByText("Cặp màu thiếu tương phản")).toBeTruthy();
    expect(screen.getByText(/Màu chữ \/ Nền trang: 1\.00:1/)).toBeTruthy();
    const warning = screen.getByRole("alert");
    expect(warning.className).toContain("--app-warning-bg");
    expect(warning.className).toContain("--app-warning-border");
    expect(warning.className).toContain("--app-warning");
  });
});

describe("theme field picker debounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("updates swatch, ink and HEX immediately while coalescing bursts to one trailing commit", () => {
    const onChange = vi.fn();
    const { container } = render(
      <ThemeField value={{ primary: "#111111" }} onChange={onChange} />,
    );
    const input = screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement;
    const label = swatchLabelFor(container, input);
    const hex = screen.getByLabelText("Mã HEX Màu thương hiệu") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "#1122aa" } });
    expect(onChange).not.toHaveBeenCalled();
    expect(hex.value).toBe("#1122AA");
    expect(label.style.backgroundColor).toBe("rgb(17, 34, 170)");
    expect(label.style.color).toBe("rgb(255, 255, 255)");

    fireEvent.input(input, { target: { value: "#445566" } });
    act(() => {
      vi.advanceTimersByTime(149);
    });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.input(input, { target: { value: "#778899" } });
    act(() => {
      vi.advanceTimersByTime(149);
    });
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ primary: "#778899" });
    expect(hex.value).toBe("#778899");
    expect(label.style.backgroundColor).toBe("rgb(119, 136, 153)");
  });

  it("flushes the last valid color on native change and avoids duplicate commits", () => {
    const onChange = vi.fn();
    render(<ThemeField value={{ primary: "#111111" }} onChange={onChange} />);
    const input = screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "#123abc" } });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "#123abc" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ primary: "#123ABC" });

    fireEvent.blur(input);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("flushes the pending color on blur", () => {
    const onChange = vi.fn();
    render(<ThemeField value={{ primary: "#111111" }} onChange={onChange} />);
    const input = screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "#abcdef" } });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ primary: "#ABCDEF" });

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("drops stale pending commits on external sync and reset", () => {
    const onChange = vi.fn();
    const { container, rerender } = render(
      <ThemeField value={{ primary: "#123456" }} onChange={onChange} />,
    );
    const input = screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement;
    const label = swatchLabelFor(container, input);
    const hex = screen.getByLabelText("Mã HEX Màu thương hiệu") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "#abcdef" } });
    expect(hex.value).toBe("#ABCDEF");

    rerender(<ThemeField value={{ primary: "#654321" }} onChange={onChange} />);
    expect(hex.value).toBe("#654321");
    expect(label.style.backgroundColor).toBe("rgb(101, 67, 33)");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.input(input, { target: { value: "#00ff00" } });
    fireEvent.click(screen.getByLabelText("Đặt lại Màu thương hiệu"));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(undefined);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("keeps valid manual HEX edits immediate and cancels pending picker commits", () => {
    const onChange = vi.fn();
    render(<ThemeField value={{ primary: "#123456" }} onChange={onChange} />);
    const input = screen.getByLabelText("Chọn Màu thương hiệu") as HTMLInputElement;
    const hex = screen.getByLabelText("Mã HEX Màu thương hiệu") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "#abcdef" } });
    fireEvent.change(hex, { target: { value: "#00ff00" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ primary: "#00FF00" });

    fireEvent.blur(hex);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
