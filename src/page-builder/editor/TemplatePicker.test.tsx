import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SitePageData } from "@/page-builder/types";
import TemplatePicker from "./TemplatePicker";

vi.mock("@/page-builder/extra", () => ({
  extraPresets: [
    {
      id: "preset-a",
      name: "Mẫu A",
      description: "Mô tả mẫu A",
      industry: "Thời trang",
      home: { root: { props: { title: "Mẫu" } }, content: [] },
    },
  ],
}));

const currentData = {
  root: { props: { title: "Trang hiện tại" } },
  content: [],
} as unknown as SitePageData;

afterEach(cleanup);

describe("TemplatePicker", () => {
  it("uses semantic app surfaces and confirms a template before applying", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <TemplatePicker
        target="home"
        currentData={currentData}
        onApply={onApply}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole("region", { name: "Chọn mẫu bố cục" }).className).toContain(
      "--app-card",
    );

    const preset = screen.getByRole("button", { name: /Mẫu A/ });
    fireEvent.click(preset);
    expect(preset.className).toContain("--app-accent");
    expect(preset.className).toContain("--app-primary");

    fireEvent.click(screen.getByRole("button", { name: "Dùng mẫu này" }));
    expect(screen.getByText(/Thay thế toàn bộ nội dung bản nháp/).className).toContain(
      "--app-warning",
    );

    fireEvent.click(screen.getByRole("button", { name: "Áp dụng mẫu" }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0].root?.props?.title).toBe("Trang hiện tại");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
