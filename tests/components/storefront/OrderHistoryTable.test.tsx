import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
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
  it("uses tenant palette tokens for the table chrome", () => {
    const { container } = renderTable();

    const table = screen.getByRole("table", { name: "Lịch sử đơn hàng" });
    expect(table.className).toContain("text-tenant-foreground/80");
    expect(table.className).not.toMatch(/slate-|gray-/);

    const wrapper = table.parentElement;
    expect(wrapper?.className).toContain("bg-tenant-surface");
    expect(wrapper?.className).toContain("border-tenant-foreground/10");

    const header = screen.getByRole("columnheader", { name: "Mã đơn" });
    expect(header.className).toContain("text-tenant-foreground/70");

    expect(screen.getByText("ORD-1001").className).toContain("text-tenant-foreground");
    expect(screen.getByText("ORD-1001").className).not.toContain("text-slate-900");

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
});
