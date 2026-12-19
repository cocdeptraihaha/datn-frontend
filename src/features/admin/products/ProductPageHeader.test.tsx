import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductPageHeader from "./ProductPageHeader";

vi.mock("next/link", async () =>
  (await import("@/test-mocks")).createLinkMockModule(),
);

afterEach(cleanup);

describe("ProductPageHeader", () => {
  it("exposes an accessible back link while keeping the route and heading text", () => {
    render(
      <ProductPageHeader
        title="Sửa sản phẩm"
        description="Cập nhật thông tin sản phẩm"
      />,
    );

    const backLink = screen.getByRole("link", {
      name: "Quay lại danh sách sản phẩm",
    });
    expect(backLink.getAttribute("href")).toBe("/admin/products");
    expect(screen.getByRole("heading", { name: "Sửa sản phẩm" })).toBeTruthy();
    expect(screen.getByText("Cập nhật thông tin sản phẩm")).toBeTruthy();
  });
});
