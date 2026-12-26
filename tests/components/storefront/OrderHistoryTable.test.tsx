import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { formatDate } from "@/lib/format";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";
import { OrderHistoryTable } from "@/components/storefront/OrderHistoryTable";

afterEach(cleanup);

const orders: CustomerHistoryOrder[] = [
  {
    id: 1,
    order_number: "ORD-1001",
    status: "open",
    fulfillment_status: "unfulfilled",
    financial_status: "paid",
    grand_total: 250000,
    created_at: "2026-12-18T10:00:00Z",
    items: [{ id: 1, product_name: "Trà", quantity: 1, total: 250000 }],
  },
  {
    id: 2,
    order_number: "ORD-1002",
    status: "cancelled",
    fulfillment_status: "returned",
    financial_status: "refunded",
    grand_total: 120000,
    created_at: "2026-12-17T10:00:00Z",
    items: [{ id: 2, product_name: "Bánh", quantity: 1, total: 120000 }],
  },
];

const renderTable = () =>
  render(
    <OrderHistoryTable
      orders={orders}
      renderAction={() => (
        <button type="button">Chi tiết</button>
      )}
    />,
  );
describe("OrderHistoryTable", () => {
  it("renders compact order cards with tenant palette tokens and header details", () => {
    const { container } = renderTable();

    const list = screen.getByRole("list", { name: "Lịch sử đơn hàng" });
    expect(list.className).toContain("space-y-3");

    const code = screen.getByText("ORD-1001");
    expect(code.className).toContain("break-all");
    expect(code.className).toContain("text-tenant-foreground");
    expect(code.className).not.toContain("text-slate-900");

    const card = code.closest("article") as HTMLElement;
    expect(card.className).toContain("bg-tenant-surface");
    expect(card.className).toContain("border-tenant-foreground/10");
    expect(card.className).toContain("rounded-xl");

    expect(screen.getByText(formatDate(orders[0].created_at))).toBeTruthy();
    expect(screen.getByText("Trà")).toBeTruthy();
    expect(screen.queryByText("và 0 sản phẩm khác")).toBeNull();

    expect(container.innerHTML).not.toMatch(/\b(?:bg|text|border)-(?:slate|gray)-\d/);
    expect(container.innerHTML).not.toMatch(/\b(?:bg|text)-white\b/);
  });

  it("keeps semantic status badges with readable backings", () => {
    renderTable();

    const badgeClass = (label: string) => screen.getByText(label).className;

    expect(badgeClass("Mới tạo")).toContain("border-blue-200");
    expect(badgeClass("Mới tạo")).toContain("bg-blue-50");
    expect(badgeClass("Mới tạo")).toContain("text-blue-700");

    expect(badgeClass("Đã thanh toán")).toContain("bg-emerald-50");
    expect(badgeClass("Đã thanh toán")).toContain("text-emerald-700");

    expect(badgeClass("Đã hủy")).toContain("bg-rose-50");
    expect(badgeClass("Đã trả hàng")).toContain("bg-amber-50");
    expect(badgeClass("Đã hoàn tiền")).toContain("bg-violet-50");

    expect(badgeClass("Chưa giao")).toContain("border-tenant-foreground/10");
    expect(badgeClass("Chưa giao")).toContain("bg-tenant-background");
    expect(badgeClass("Chưa giao")).toContain("text-tenant-foreground/80");
    expect(badgeClass("Chưa giao")).not.toMatch(/slate-|gray-/);
  });
  it("shows only the first product as the main title with its variant, price, quantity and additional line count", () => {
    const manyOrders: CustomerHistoryOrder[] = [
      {
        ...orders[0],
        id: 3,
        order_number: "ORD-2001",
        grand_total: 610000,
        items: [
          { id: 11, product_name: "Trà sen", variant_title: "SKU-REG", sku: "SKU-REG", options_snapshot: { color: "Pink", size: "S" }, image_url: "https://media.example.invalid/tea.jpg", price: 120000, quantity: 2, total: 240000 },
          { id: 12, product_name: "Bánh pía", variant_title: "Gói 4 cái", price: 90000, quantity: 3, total: 270000 },
          { id: 13, product_name: "Mứt gừng", price: 50000, quantity: 1, total: 50000 },
        ],
      },
    ];

    render(
      <OrderHistoryTable
        orders={manyOrders}
        renderAction={() => <button type="button">Chi tiết</button>}
      />,
    );

    const title = screen.getByText("Trà sen");
    expect(title).toBeTruthy();
    expect(title.compareDocumentPosition(screen.getByText("ORD-2001")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("S - Pink")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Trà sen" }).getAttribute("src")).toBe("https://media.example.invalid/tea.jpg");
    expect(screen.queryByText("SKU-REG")).toBeNull();
    expect(screen.getByText(/Đơn giá 120\.000/)).toBeTruthy();
    expect(screen.getByText("SL 2")).toBeTruthy();
    expect(screen.queryByText("Bánh pía")).toBeNull();
    expect(screen.queryByText("Gói 4 cái")).toBeNull();
    expect(screen.queryByText(/Đơn giá 90\.000/)).toBeNull();
    expect(screen.queryByText("SL 3")).toBeNull();
    expect(screen.queryByText("Mứt gừng")).toBeNull();
    expect(screen.getByText("và 2 sản phẩm khác")).toBeTruthy();
    expect(screen.getByText("6 sản phẩm")).toBeTruthy();
    expect(screen.getByText(/610\.000/)).toBeTruthy();
  });
  it("renders one Chi tiết action per card and keeps long order codes inside the card", () => {
    const longCode = `ORD-${"X".repeat(48)}`;
    const longOrders: CustomerHistoryOrder[] = [
      { ...orders[0], order_number: longCode },
    ];
    render(
      <OrderHistoryTable
        orders={longOrders}
        renderAction={() => <button type="button">Chi tiết</button>}
      />,
    );

    const code = screen.getByText(longCode);
    expect(code.className).toContain("break-all");

    const card = code.closest("article") as HTMLElement;
    expect(card.className).toContain("overflow-hidden");
    expect(within(card).getAllByRole("button", { name: "Chi tiết" })).toHaveLength(1);
    expect(within(card).getAllByText("Chi tiết")).toHaveLength(1);
    expect(screen.queryByRole("table")).toBeNull();
  });
});