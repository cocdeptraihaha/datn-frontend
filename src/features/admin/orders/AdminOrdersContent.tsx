"use client";

import dynamic from "next/dynamic";
import { RefreshCw, ShoppingBag } from "lucide-react";
import OrderFiltersBar from "./OrderFiltersBar";
import OrderListTable from "./OrderListTable";
import OrderListTabs from "./OrderListTabs";
import useAdminOrders from "./useAdminOrders";

const OrderDetailDialog = dynamic(
  () => import("@/components/admin/OrderDetailDialog"),
  { ssr: false },
);

export default function AdminOrdersContent({
  tenantId,
  canView,
  accessLoading,
}: {
  tenantId: string | null;
  canView: boolean;
  accessLoading: boolean;
}) {
  const orders = useAdminOrders({ tenantId, canView, accessLoading });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)] flex items-center gap-2.5">
            <ShoppingBag className="h-7 w-7 text-[var(--app-accent-foreground)]" />
            Quản Lý Đơn Hàng
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Theo dõi đơn hàng, thanh toán và giao hàng trên ba trạng thái độc
            lập.
          </p>
        </div>

        <button
          onClick={() => void orders.refetchOrders()}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--app-card)] border border-[var(--app-border)] hover:bg-[var(--app-muted)] rounded-xl text-sm font-semibold text-[var(--app-card-foreground)] transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${orders.loading ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
          />
          Làm mới
        </button>
      </div>

      {orders.linkedOrderError ? (
        <div
          role="alert"
          className="admin-card flex flex-wrap items-center gap-3 p-4 text-sm text-[var(--app-card-foreground)]"
        >
          <span>{orders.linkedOrderError}</span>
          {orders.linkedOrderRetryable ? (
            <button
              type="button"
              onClick={() => void orders.detailQuery.refetch()}
              className="min-h-11 rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              Thử lại
            </button>
          ) : null}
          <button
            type="button"
            onClick={orders.closeOrder}
            className="min-h-11 rounded-lg px-2 font-semibold focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            Đóng thông báo
          </button>
        </div>
      ) : orders.rawOrderId !== null &&
        (orders.accessLoading || orders.linkedOrderPending) ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải chi tiết đơn hàng…
        </p>
      ) : null}

      <OrderListTabs
        activeTab={orders.activeTab}
        statusCounts={orders.statusCounts}
        onTabChange={(tabId) => {
          orders.setActiveTab(tabId);
          orders.resetPage();
        }}
      />

      <OrderFiltersBar
        search={orders.search}
        onSearchChange={(value) => {
          orders.setSearch(value);
          orders.resetPage();
        }}
        financialFilter={orders.financialFilter}
        onFinancialChange={(value) => {
          orders.setFinancialFilter(value);
          orders.resetPage();
        }}
        fulfillmentFilter={orders.fulfillmentFilter}
        onFulfillmentChange={(value) => {
          orders.setFulfillmentFilter(value);
          orders.resetPage();
        }}
        codPendingRemittance={orders.codPendingRemittance}
        onCodPendingRemittanceChange={(value) => {
          orders.setCodPendingRemittance(value);
          orders.resetPage();
        }}
        hasFilters={orders.hasFilters}
        onClearFilters={orders.clearFilters}
        onSearchSubmit={orders.handleSearchSubmit}
      />

      <OrderListTable
        loading={orders.loading}
        orders={orders.orders}
        isPending={orders.isPending}
        hasFilters={orders.hasFilters}
        pageInfo={orders.pageInfo}
        isFetching={orders.isFetching}
        onPageChange={orders.setPage}
        onOpenOrder={(order) => {
          orders.setSelectedOrder(order);
          orders.removeOrderId();
        }}
      />

      {orders.orderInDialog[0] && (
        <OrderDetailDialog
          order={orders.orderInDialog[0]}
          isUpdating={orders.isUpdating}
          onClose={orders.closeOrder}
          onUpdateStatus={orders.handleUpdateStatus}
          onCodCollect={(orderId, reference, amountDong) =>
            orders.handleCodEvent(orderId, "collection", reference, amountDong)
          }
          onCodRemit={(orderId, reference, amountDong) =>
            orders.handleCodEvent(orderId, "remittance", reference, amountDong)
          }
        />
      )}
    </div>
  );
}
