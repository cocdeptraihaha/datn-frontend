import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductSpecs from "@/page-builder/components/ProductSpecs";

const context = {
  product: {
    id: 1,
    name: "Sản phẩm",
    slug: "san-pham",
    base_price: 100000,
    specs: {
      "Màu sắc": "Đen",
      "Bộ nhớ": "256GB",
      "Bảo hành": "12 tháng",
      "Xuất xứ": "Việt Nam",
      "Trọng lượng": "180g",
    },
  },
  loading: false,
  error: false,
  isAdminPreview: false,
};

vi.mock("@/page-builder/product/product-context", () => ({
  useProductLayoutContext: () => context,
}));

const rows = [
  { key: "Bộ nhớ", group: "Cấu hình", label: "Dung lượng" },
  { key: "Màu sắc", group: "Cấu hình" },
  { key: "Bảo hành", group: "Dịch vụ", hidden: true },
  { key: "Xuất xứ", group: "Dịch vụ" },
];

describe("ProductSpecs modes and row configuration", () => {
  afterEach(() => cleanup());

  it("renders grouped rows in configured order and hides hidden rows", () => {
    render(<ProductSpecs mode="grouped" rows={rows} />);

    expect(screen.getByRole("heading", { name: "Thông số kỹ thuật" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Cấu hình" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Dịch vụ" })).toBeTruthy();
    expect(screen.getByText("Dung lượng")).toBeTruthy();
    expect(screen.queryByText("Bảo hành")).toBeNull();

    const labels = screen.getAllByText(/Dung lượng|Màu sắc|Xuất xứ|Trọng lượng/).map((node) => node.textContent);
    expect(labels.indexOf("Dung lượng")).toBeLessThan(labels.indexOf("Màu sắc"));
    expect(labels.indexOf("Màu sắc")).toBeLessThan(labels.indexOf("Xuất xứ"));
  });

  it("switches groups in tabs mode and shows accordion groups", () => {
    const { rerender, container } = render(<ProductSpecs mode="tabs" rows={rows} />);

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Cấu hình", "Dịch vụ", "Thông số chung"]);
    expect(screen.getByText("Dung lượng")).toBeTruthy();
    expect(screen.queryByText("Xuất xứ")).toBeNull();

    fireEvent.click(tabs[1]);
    expect(screen.getByText("Xuất xứ")).toBeTruthy();
    expect(screen.queryByText("Dung lượng")).toBeNull();

    rerender(<ProductSpecs mode="accordion" rows={rows} />);
    expect(container.querySelectorAll("details")).toHaveLength(3);
    expect(container.querySelector("details")?.open).toBe(true);
  });

  it("renders highlights and respects highlightKeys", () => {
    const { rerender } = render(<ProductSpecs mode="highlights" rows={rows} />);

    expect(screen.getByText("Trọng lượng")).toBeTruthy();
    expect(screen.getByText("180g")).toBeTruthy();

    rerender(
      <ProductSpecs mode="highlights" rows={rows} highlightKeys={["Xuất xứ", "Trọng lượng"]} />,
    );
    expect(screen.getByText("Việt Nam")).toBeTruthy();
    expect(screen.getByText("180g")).toBeTruthy();
    expect(screen.queryByText("Đen")).toBeNull();
  });

  it("uses defaults with minimal props and the emptyText fallback", () => {
    render(<ProductSpecs />);
    expect(screen.getByRole("heading", { name: "Thông số kỹ thuật" })).toBeTruthy();
    expect(screen.getByText("Đen")).toBeTruthy();
  });

  it("applies mobile touch sizing and readable spec text", () => {
    const { rerender, container } = render(<ProductSpecs mode="tabs" rows={rows} />);

    expect(screen.getAllByRole("tab")[0]?.className).toContain("max-sm:min-h-11");
    expect(container.querySelector(".divide-y")?.className).toContain("max-sm:text-sm");

    rerender(<ProductSpecs mode="accordion" rows={rows} />);
    expect(container.querySelector("summary")?.className).toContain("max-sm:min-h-12");

    rerender(<ProductSpecs mode="highlights" rows={rows} />);
    expect(screen.getByText("Trọng lượng").className).toContain("max-sm:text-sm");
    expect(screen.getByText("180g").className).toContain("max-sm:text-base");
  });
});
