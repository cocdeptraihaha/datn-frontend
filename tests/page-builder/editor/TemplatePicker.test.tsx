import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { productLayouts } from "@/page-builder/extra/product-layouts";
import type { SitePageData } from "@/page-builder/types";
import TemplatePicker from "@/page-builder/editor/TemplatePicker";

vi.mock("@/page-builder/extra", () => ({
  extraPresets: [
    {
      id: "preset-a",
      name: "Mẫu A",
      description: "Mô tả mẫu A",
      industry: "Thời trang",
      home: {
        root: {
          props: {
            title: "Mẫu",
            theme: {
              primary: "#047857",
              accent: "#b45309",
              background: "#fefce8",
              surface: "#ffffff",
              foreground: "#0f172a",
            },
          },
        },
        content: [],
      },
      collection: {
        root: {
          props: {
            title: "Mẫu bộ sưu tập",
            theme: {
              primary: "#047857",
              accent: "#b45309",
              background: "#fefce8",
              surface: "#ffffff",
              foreground: "#0f172a",
            },
          },
        },
        content: [],
      },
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

  it("applies preset themes unchanged for home and collection targets", () => {
    const presetTheme = {
      primary: "#047857",
      accent: "#b45309",
      background: "#fefce8",
      surface: "#ffffff",
      foreground: "#0f172a",
    };
    const currentTheme = {
      primary: "#123456",
      accent: "#abcdef",
      background: "#ffffff",
      surface: "#ffffff",
      foreground: "#000000",
    };
    const themedCurrent = {
      root: { props: { title: "Trang hiện tại", theme: currentTheme } },
      content: [],
    } as unknown as SitePageData;

    for (const target of ["home", "collection"] as const) {
      const onApply = vi.fn();
      const onClose = vi.fn();
      const { unmount } = render(
        <TemplatePicker
          target={target}
          currentData={themedCurrent}
          onApply={onApply}
          onClose={onClose}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: /Mẫu A/ }));
      fireEvent.click(screen.getByRole("button", { name: "Dùng mẫu này" }));
      const warning = screen.getByText(/Thay thế toàn bộ nội dung bản nháp/);
      expect(warning.textContent).not.toContain("bảng màu hiện tại được giữ nguyên");

      fireEvent.click(screen.getByRole("button", { name: "Áp dụng mẫu" }));
      expect(onApply).toHaveBeenCalledTimes(1);
      const applied = onApply.mock.calls[0][0] as SitePageData;
      expect(applied.root?.props?.title).toBe("Trang hiện tại");
      expect(applied.root?.props?.theme).toEqual(presetTheme);
      expect(onClose).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  it("shows only the seven product layouts for product target and preserves title and theme", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const theme = {
      primary: "#123456",
      accent: "#abcdef",
      background: "#ffffff",
      surface: "#ffffff",
      foreground: "#000000",
    };
    const themedData = {
      root: { props: { title: "Sản phẩm hiện tại", theme } },
      content: [],
    } as unknown as SitePageData;

    render(
      <TemplatePicker
        target="product"
        currentData={themedData}
        onApply={onApply}
        onClose={onClose}
      />,
    );

    expect(screen.queryByRole("button", { name: /Mẫu A/ })).toBeNull();
    const productButtons = screen
      .getAllByRole("button")
      .filter((button) => button.hasAttribute("aria-pressed"));
    expect(productButtons).toHaveLength(7);

    const basic = screen.getByRole("button", { name: /Cơ bản 6\/6/ });
    const fashion = screen.getByRole("button", { name: /Thời trang/ });
    fireEvent.click(basic);
    expect(basic.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(fashion);
    expect(fashion.getAttribute("aria-pressed")).toBe("true");
    expect(basic.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Dùng mẫu này" }));
    expect(
      screen.getByText(/Tiêu đề và bảng màu hiện tại được giữ nguyên/).className,
    ).toContain("--app-warning");

    fireEvent.click(screen.getByRole("button", { name: "Áp dụng mẫu" }));
    expect(onApply).toHaveBeenCalledTimes(1);
    const applied = onApply.mock.calls[0][0] as SitePageData;
    expect(applied.root?.props?.title).toBe("Sản phẩm hiện tại");
    expect(applied.root?.props?.theme).toEqual(theme);
    expect((applied.content[0] as { props?: { id?: string } }).props?.id).toBe(
      "pl-fashion-main",
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("applies each selected product layout with its own content", () => {
    const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    for (const preset of productLayouts) {
      const onApply = vi.fn();
      const onClose = vi.fn();
      const { unmount } = render(
        <TemplatePicker
          target="product"
          currentData={currentData}
          onApply={onApply}
          onClose={onClose}
        />,
      );

      fireEvent.click(
        screen.getByRole("button", { name: new RegExp(escape(preset.name)) }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Dùng mẫu này" }));
      fireEvent.click(screen.getByRole("button", { name: "Áp dụng mẫu" }));

      expect(onApply).toHaveBeenCalledTimes(1);
      const applied = onApply.mock.calls[0][0] as SitePageData;
      const expectedFirst = preset.product.content[0] as { props?: { id?: string } };
      const appliedFirst = applied.content[0] as { props?: { id?: string } };
      expect(appliedFirst.props?.id).toBe(expectedFirst.props?.id);
      expect(applied.root?.props?.title).toBe("Trang hiện tại");
      expect(onClose).toHaveBeenCalledTimes(1);
      unmount();
    }
  });
});
