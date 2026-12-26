import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import OrderItemsPanel from "@/features/admin/orders/OrderItemsPanel";

afterEach(cleanup);
describe("merchant order item thumbnail", () => {
  it("renders only the authorized image field, preserving historic name and variant data", () => {
    render(<OrderItemsPanel order={{ items: [
      { id: 1, product_name: "Historic shirt", variant_title: "S - Pink", image_url: "https://media.example.invalid/variant.jpg", quantity: 2, unit_price: 1000 },
      { id: 2, product_name: "Deleted item", quantity: 1, image_url: null },
      { id: 3, product_name: "Legacy item", quantity: 1 },
      { id: 4, product_name: "Unsafe item", quantity: 1, image_url: "javascript:alert(1)" },
    ] }} />);
    const image = screen.getByRole("img", { name: "Historic shirt" });
    expect(image.getAttribute("src")).toBe("https://media.example.invalid/variant.jpg");
    expect(image.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(screen.getByText("S - Pink")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Chưa có ảnh: Deleted item" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Chưa có ảnh: Legacy item" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Chưa có ảnh: Unsafe item" })).toBeTruthy();
    fireEvent.error(image);
    expect(screen.queryByRole("img", { name: "Historic shirt" })).toBeNull();
    expect(screen.getByRole("img", { name: "Chưa có ảnh: Historic shirt" })).toBeTruthy();
  });
});
