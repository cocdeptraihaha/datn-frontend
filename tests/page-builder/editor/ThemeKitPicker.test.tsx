import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getThemeKit, themeKits } from "@/page-builder/theme-kits";
import ThemeKitPicker from "@/page-builder/editor/ThemeKitPicker";

afterEach(cleanup);

describe("ThemeKitPicker", () => {
  it("previews the selected kit and shows the active palette", () => {
    const minimal = getThemeKit("minimal")!;

    render(
      <ThemeKitPicker
        currentTheme={minimal.palette}
        storeName="Cửa hàng A"
        onApply={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"))).toHaveLength(3);
    expect(screen.getByText("Đang dùng")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Xem trước giao diện Tối giản cho Cửa hàng A" })).toBeTruthy();

    const fashionButton = screen.getByRole("button", { name: /Thời trang/ });
    fireEvent.click(fashionButton);

    expect(fashionButton.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("img", { name: "Xem trước giao diện Thời trang cho Cửa hàng A" })).toBeTruthy();
  });

  it("confirms a palette-only change without touching the layout", () => {
    const onApply = vi.fn();
    const fashion = getThemeKit("fashion")!;

    render(
      <ThemeKitPicker currentTheme={null} storeName="Shop" onApply={onApply} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Thời trang/ }));
    fireEvent.click(screen.getByRole("button", { name: "Đổi bảng màu" }));

    expect(screen.getByText(/Nội dung hiện tại được giữ nguyên/)).toBeTruthy();
    expect(onApply).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.queryByRole("button", { name: "Xác nhận đổi bảng màu" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Đổi bảng màu" }));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đổi bảng màu" }));

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith(fashion, "palette");
  });

  it("requires explicit opt-in before replacing the layout", () => {
    const onApply = vi.fn();
    const modern = getThemeKit("modern")!;

    render(
      <ThemeKitPicker currentTheme={null} storeName="Shop" onApply={onApply} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Hiện đại/ }));
    fireEvent.click(screen.getByRole("button", { name: "Thay bố cục mẫu" }));

    const warning = screen.getByRole("alert");
    expect(warning.textContent).toContain("Thay thế toàn bộ nội dung bản nháp hiện tại");
    expect(onApply).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận thay bố cục" }));

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith(modern, "layout");
  });

  it("closes from the accessible close button", () => {
    const onClose = vi.fn();
    render(
      <ThemeKitPicker currentTheme={null} storeName="Shop" onApply={vi.fn()} onClose={onClose} />,
    );

    expect(themeKits).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Đóng bộ giao diện" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
