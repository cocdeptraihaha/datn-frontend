import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatePicker } from "@/components/ui/date-picker";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const Harness = ({
  initial = "",
  mode = "date",
  min,
  max,
}: {
  initial?: string;
  mode?: "date" | "datetime";
  min?: string;
  max?: string;
}) => {
  const [value, setValue] = useState(initial);
  const [invalid, setInvalid] = useState(false);
  return (
    <div>
      <label htmlFor="picker">Ngày</label>
      <DatePicker
        id="picker"
        mode={mode}
        value={value}
        onChange={setValue}
        min={min}
        max={max}
        onInvalidChange={setInvalid}
      />
      <output data-testid="value">{value}</output>
      <output data-testid="invalid">{String(invalid)}</output>
    </div>
  );
};

describe("DatePicker", () => {
  it("masks manual typing and emits ISO date values", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Ngày") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "22122026" } });
    expect(input.value).toBe("22/12/2026");
    expect(screen.getByTestId("value").textContent).toBe("2026-12-22");
  });

  it("rejects impossible dates and never emits them, then clears the error on correction", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Ngày") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "31022026" } });
    expect(input.value).toBe("31/02/2026");
    expect(screen.getByRole("alert").textContent).toBe("Ngày không hợp lệ.");
    expect(screen.getByTestId("value").textContent).toBe("");
    expect(screen.getByTestId("invalid").textContent).toBe("true");
    expect(input.getAttribute("aria-invalid")).toBe("true");

    fireEvent.change(input, { target: { value: "22122026" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByTestId("value").textContent).toBe("2026-12-22");
    expect(screen.getByTestId("invalid").textContent).toBe("false");
  });

  it("keeps focus and typing on click and opens the calendar only from the icon or ArrowDown", async () => {
    render(<Harness />);
    const input = screen.getByLabelText("Ngày");
    fireEvent.click(input);
    expect(screen.queryByRole("dialog", { name: "Chọn ngày" })).toBeNull();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(await screen.findByRole("dialog", { name: "Chọn ngày" })).toBeTruthy();
  });

  it("validates bounds and accepts dates inside bounds", () => {
    render(<Harness min="2026-12-10" max="2026-12-20" />);
    const input = screen.getByLabelText("Ngày") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "09122026" } });
    expect(screen.getByRole("alert").textContent).toBe("Ngày phải từ 10/12/2026 trở về sau.");

    fireEvent.change(input, { target: { value: "21122026" } });
    expect(screen.getByRole("alert").textContent).toBe("Ngày phải từ 20/12/2026 trở về trước.");

    fireEvent.change(input, { target: { value: "15122026" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByTestId("value").textContent).toBe("2026-12-15");
  });

  it("clears the value with the clear button", () => {
    render(<Harness initial="2026-12-22" />);
    expect((screen.getByLabelText("Ngày") as HTMLInputElement).value).toBe("22/12/2026");
    fireEvent.click(screen.getByRole("button", { name: "Xóa ngày" }));
    expect((screen.getByLabelText("Ngày") as HTMLInputElement).value).toBe("");
    expect(screen.getByTestId("value").textContent).toBe("");
  });

  it("shows a Vietnamese calendar and selects a day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T03:00:00Z"));
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Mở lịch chọn ngày" }));
    const dialog = await screen.findByRole("dialog", { name: "Chọn ngày" });
    const headers = Array.from(dialog.querySelectorAll("thead th")).map((header) =>
      header.textContent?.trim(),
    );
    expect(headers).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
    expect(dialog.querySelectorAll("thead tr")).toHaveLength(1);
    const grid = dialog.querySelector("table");
    expect(grid?.className).toContain("w-[252px]");
    expect(grid?.className).toContain("table-fixed");
    const dayButtons = Array.from(dialog.querySelectorAll("button")).filter(
      (button) => button.textContent?.trim() === "15",
    );
    fireEvent.click(dayButtons[0]);
    expect((screen.getByLabelText("Ngày") as HTMLInputElement).value).toBe("15/12/2026");
    expect(screen.getByTestId("value").textContent).toBe("2026-12-15");
  });

  it("supports month and year dropdown navigation", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T03:00:00Z"));
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Mở lịch chọn ngày" }));
    const dialog = await screen.findByRole("dialog", { name: "Chọn ngày" });
    const selects = Array.from(dialog.querySelectorAll("select"));
    expect(selects.length).toBeGreaterThanOrEqual(2);
    const yearSelect = selects.find((select) =>
      Array.from(select.options).some((option) => option.value === "2025"),
    );
    const monthSelect = selects.find((select) =>
      Array.from(select.options).some((option) => option.value === "1"),
    );
    expect(yearSelect).toBeTruthy();
    expect(monthSelect).toBeTruthy();
    expect(Array.from(monthSelect!.options).map((option) => option.textContent)).toEqual(
      Array.from({ length: 12 }, (_, index) => `Tháng ${index + 1}`),
    );
    expect(monthSelect!.parentElement?.textContent).toContain("Tháng 12");
    fireEvent.change(yearSelect!, { target: { value: "2025" } });
    fireEvent.change(monthSelect!, { target: { value: "1" } });
    await waitFor(() => {
      const currentMonthSelect = Array.from(dialog.querySelectorAll("select")).find((select) =>
        Array.from(select.options).some((option) => option.value === "1"),
      );
      expect(currentMonthSelect?.value).toBe("1");
      expect(currentMonthSelect?.parentElement?.textContent).toContain("Tháng 1");
      const currentYearSelect = Array.from(dialog.querySelectorAll("select")).find((select) =>
        Array.from(select.options).some((option) => option.value === "2025"),
      );
      expect(currentYearSelect?.value).toBe("2025");
    });
  });

  it("keeps dropdown labels inline with chevrons and nav on one caption row", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T03:00:00Z"));
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Mở lịch chọn ngày" }));
    const dialog = await screen.findByRole("dialog", { name: "Chọn ngày" });

    const monthSelect = Array.from(dialog.querySelectorAll("select")).find((select) =>
      Array.from(select.options).some((option) => option.value === "1"),
    )!;
    const yearSelect = Array.from(dialog.querySelectorAll("select")).find((select) =>
      Array.from(select.options).some((option) => option.value === "2025"),
    )!;
    const monthRoot = monthSelect.parentElement!;
    const label = monthRoot.querySelector('[aria-hidden="true"]')!;
    expect(label.textContent).toBe("Tháng 12");
    expect(label.className).toContain("inline-flex");
    expect(label.className).toContain("items-center");
    expect(label.className).toContain("whitespace-nowrap");
    expect(label.className).toContain("gap-1");
    expect(label.querySelector("svg")).toBeTruthy();
    expect(monthRoot.className).toContain("focus-within:ring-2");

    const dropdowns = monthRoot.parentElement!;
    expect(dropdowns.contains(yearSelect)).toBe(true);
    expect(dropdowns.className).toContain("flex");
    expect(dropdowns.className).toContain("items-center");
    const caption = dropdowns.parentElement!;
    expect(caption.className).toContain("flex");
    expect(caption.className).toContain("pr-[4.5rem]");
    const nav = caption.nextElementSibling!;
    expect(nav.tagName).toBe("NAV");
    expect(nav.className).toContain("h-9");
    expect(nav.className).toContain("items-center");
  });

  it("distinguishes selected solid from today outlined and keeps roving keyboard focus", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T03:00:00Z"));
    render(<Harness initial="2026-12-15" />);
    fireEvent.click(screen.getByRole("button", { name: "Mở lịch chọn ngày" }));
    const dialog = await screen.findByRole("dialog", { name: "Chọn ngày" });

    const selectedCell = dialog.querySelector('[data-day="2026-12-15"]')!;
    const todayCell = dialog.querySelector('[data-day="2026-12-22"]')!;
    expect(selectedCell.getAttribute("data-selected")).toBe("true");
    expect(selectedCell.className).toContain("[&>button]:bg-[var(--app-primary)]");
    expect(todayCell.getAttribute("data-today")).toBe("true");
    expect(todayCell.className).toContain("[&>button]:ring-1");
    expect(todayCell.className).toContain("ring-[var(--app-primary)]");
    expect(todayCell.className).not.toContain("[&>button]:bg-[var(--app-primary)]");

    const selectedButton = selectedCell.querySelector("button")!;
    expect(selectedButton.className).toContain("focus-visible:ring-2");
    const rovingButtons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("td button")).filter(
      (button) => button.tabIndex === 0,
    );
    expect(rovingButtons).toHaveLength(1);
  });

  it("supports keyboard opening and Escape closing", async () => {
    render(<Harness />);
    const input = screen.getByLabelText("Ngày");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(await screen.findByRole("dialog", { name: "Chọn ngày" })).toBeTruthy();
    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Chọn ngày" })).toBeNull());
  });

  it("handles HH:mm datetime typing and time editing", async () => {
    render(<Harness mode="datetime" />);
    const input = screen.getByLabelText("Ngày") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "221220260830" } });
    expect(input.value).toBe("22/12/2026 08:30");
    expect(screen.getByTestId("value").textContent).toBe("2026-12-22T08:30");

    fireEvent.click(screen.getByRole("button", { name: "Mở lịch chọn ngày giờ" }));
    const timeInput = (await screen.findByLabelText("Giờ (HH:mm)")) as HTMLInputElement;
    fireEvent.change(timeInput, { target: { value: "0930" } });
    expect(timeInput.value).toBe("09:30");
    expect(screen.getByTestId("value").textContent).toBe("2026-12-22T09:30");

    fireEvent.change(timeInput, { target: { value: "2500" } });
    expect(screen.getByText("Giờ không hợp lệ.")).toBeTruthy();
    expect(screen.getByTestId("invalid").textContent).toBe("true");
    expect(screen.getByTestId("value").textContent).toBe("2026-12-22T09:30");

    fireEvent.change(timeInput, { target: { value: "0830" } });
    expect(screen.queryByText("Giờ không hợp lệ.")).toBeNull();
    expect(screen.getByTestId("invalid").textContent).toBe("false");
    expect(screen.getByTestId("value").textContent).toBe("2026-12-22T08:30");
  });

  it("renders accessible popover content with existing theme tokens", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Mở lịch chọn ngày" }));
    const dialog = await screen.findByRole("dialog", { name: "Chọn ngày" });
    expect(dialog.className).toContain("var(--app-popover)");
  });
});
