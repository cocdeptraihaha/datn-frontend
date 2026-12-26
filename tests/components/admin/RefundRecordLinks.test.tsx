import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RefundRecordLinks, { adminRefundHref, RefundRecordLink } from "@/components/admin/RefundRecordLinks";
const access = vi.hoisted(() => ({ tenantId: "shop-a" as string | null, loading: false, switchingStoreId: null as string | null, can: (p: string): boolean => p === "orders.view" }));
vi.mock("@/components/admin/AdminAccessProvider", () => ({ useAdminAccess: () => access }));
beforeEach(() => { access.tenantId = "shop-a"; access.loading = false; access.switchingStoreId = null; access.can = p => p === "orders.view"; });
afterEach(cleanup);
describe("refund record navigation", () => {
  it("uses exact deduplicated IDs and keeps current tenant in each link", () => {
    render(<RefundRecordLinks refunds={[{ id: 11, status: "pending" }, { id: 12, status: "confirmed" }, { id: 11 }, { id: "bad" }, { id: 0 }]} />);
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Hoàn tiền #11" }).getAttribute("href")).toBe("/admin/payments/refunds?refund_id=11&tenant=shop-a");
    expect(screen.getByRole("link", { name: "Hoàn tiền #12" }).getAttribute("href")).toBe("/admin/payments/refunds?refund_id=12&tenant=shop-a");
    expect(adminRefundHref(10, "a&b")).toBe("/admin/payments/refunds?refund_id=10&tenant=a%26b");
    for (const id of [null, undefined, 0, -1, 1.2, Infinity, "11?x", Number.MAX_SAFE_INTEGER + 1]) expect(adminRefundHref(id, "shop-a")).toBeNull();
  });
  it("never renders a link for missing access context, invalid IDs, or denied permission", () => {
    const view = render(<RefundRecordLink refundId={5} />);
    expect(screen.getByRole("link")).toBeTruthy();
    access.can = () => false;
    view.rerender(<RefundRecordLink refundId={5} />);
    expect(screen.queryByRole("link")).toBeNull();
    access.can = () => true;
    access.switchingStoreId = "shop-b";
    view.rerender(<RefundRecordLink refundId={5} />);
    expect(screen.queryByRole("link")).toBeNull();
    access.switchingStoreId = null;
    view.rerender(<RefundRecordLink refundId={null} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
