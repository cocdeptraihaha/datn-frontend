import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductFormLayout from "@/features/admin/products/ProductFormLayout";

vi.mock("next/link", async () =>
  (await import("../../../support/test-mocks")).createLinkMockModule(),
);

afterEach(cleanup);

describe("ProductFormLayout", () => {
  it("exposes an accessible back link while keeping the route and heading text", () => {
    render(
      <ProductFormLayout
        title="Sửa sản phẩm"
        description="Cập nhật thông tin sản phẩm"
        onSubmit={() => {}}
      >
        <p>Nội dung biểu mẫu</p>
      </ProductFormLayout>,
    );

    const backLink = screen.getByRole("link", {
      name: "Quay lại danh sách sản phẩm",
    });
    expect(backLink.getAttribute("href")).toBe("/admin/products");
    expect(screen.getByRole("heading", { name: "Sửa sản phẩm" })).toBeTruthy();
    expect(screen.getByText("Cập nhật thông tin sản phẩm")).toBeTruthy();

    const form = screen.getByText("Nội dung biểu mẫu").closest("form");
    expect(form).toBeTruthy();
    expect(form?.noValidate).toBe(true);
  });
});
