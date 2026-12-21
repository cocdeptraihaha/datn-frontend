"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Package, X } from "lucide-react";
import { OrderHistoryTable } from "@/components/storefront/OrderHistoryTable";
import { OrderReceiptActions } from "@/components/storefront/OrderReceiptActions";
import {
  OrderResumePaymentButton,
  type CustomerOrderWithPayment,
} from "@/components/storefront/OrderResumePaymentButton";
import {
  isCustomerOrderAccessError,
  useCustomerOrderHistoryQuery,
} from "@/features/customer-orders/queries";
import type { CustomerOrderHistoryFilters } from "@/features/customer-orders/queries";
import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
} from "@/lib/orderStatus";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import AccountOrderDetail from "./AccountOrderDetail";
import { useStorefrontTheme } from "@/components/storefront/StorefrontThemeProvider";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";

const toStatusOptions = (source: Record<string, { label: string }>) =>
  Object.entries(source).map(([value, meta]) => ({ value, label: meta.label }));

const ORDER_STATUS_TABS = [
  { value: "", label: "Tất cả" },
  ...toStatusOptions(ORDER_STATUS),
];

export default function AccountOrdersPanel({ active }: { active: boolean }) {
  const { theme } = useStorefrontTheme();
  const [ordersPage, setOrdersPage] = useState(1);
  const [orderSearchDraft, setOrderSearchDraft] = useState("");
  const [appliedOrderNumber, setAppliedOrderNumber] = useState<string | null>(null);
  const [orderFilters, setOrderFilters] = useState<CustomerOrderHistoryFilters>({});
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const ordersQuery = useCustomerOrderHistoryQuery(
    ordersPage,
    active,
    appliedOrderNumber,
    orderFilters,
  );
  const orders = ordersQuery.data?.orders ?? [];
  const pageInfo = ordersQuery.data?.pageInfo ?? null;
  const ordersLoading = ordersQuery.isLoading;
  const trimmedOrderSearch = orderSearchDraft.trim();
  const isOrderSearchActive = appliedOrderNumber !== null;
  const showOrderSearchClear = isOrderSearchActive || trimmedOrderSearch !== "";
  const hasStatusFilters = Boolean(
    orderFilters.status ||
      orderFilters.fulfillment_status ||
      orderFilters.financial_status,
  );
  const activeSecondaryFilterCount =
    Number(Boolean(orderFilters.fulfillment_status)) +
    Number(Boolean(orderFilters.financial_status)) +
    Number(orderFilters.sort !== undefined && orderFilters.sort !== "newest");
  const hasOrderFilters = Boolean(
    hasStatusFilters ||
      (orderFilters.sort !== undefined && orderFilters.sort !== "newest"),
  );
  const ordersEmpty = ordersQuery.isSuccess && orders.length === 0;
  const orderFilterNoMatch = hasStatusFilters && ordersEmpty;
  const orderSearchNotFound =
    isOrderSearchActive &&
    !hasStatusFilters &&
    ordersQuery.isSuccess &&
    orders.length === 0;

  if (!active) {
    return null;
  }

  const handleOrderSearchClear = () => {
    setOrderSearchDraft("");
    setAppliedOrderNumber(null);
    setOrdersPage(1);
  };

  const handleOrderFilterChange = (
    key: "status" | "fulfillment_status" | "financial_status",
    value: string,
  ) => {
    setOrderFilters((current) => {
      const next: CustomerOrderHistoryFilters = { ...current };
      if (value) {
        next[key] = value;
      } else {
        delete next[key];
      }
      return next;
    });
    setOrdersPage(1);
  };

  const handleOrderSortChange = (value: string) => {
    setOrderFilters((current) => {
      const next: CustomerOrderHistoryFilters = { ...current };
      if (value === "oldest") {
        next.sort = "oldest";
      } else {
        delete next.sort;
      }
      return next;
    });
    setOrdersPage(1);
  };

  const handleOrderFiltersClear = () => {
    setOrderFilters({});
    setOrdersPage(1);
  };

  const fulfillmentOptions = toStatusOptions(FULFILLMENT_STATUS);
  const financialOptions = toStatusOptions(FINANCIAL_STATUS);

  return (
    <>
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold text-tenant-foreground">Lịch sử đơn hàng</h2>
          {ordersQuery.isSuccess && (
            <p className="text-sm text-tenant-foreground/70">
              {ordersQuery.data?.pageInfo?.total ?? orders.length} đơn hàng
            </p>
          )}
        </div>
        <div role="tablist" aria-label="Trạng thái đơn hàng" className="flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto p-1">
          {ORDER_STATUS_TABS.map((option) => {
            const active = (orderFilters.status ?? "") === option.value;
            return (
              <button
                key={option.value || "all"}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleOrderFilterChange("status", option.value)}
                className={`inline-flex h-11 min-w-0 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-background ${
                  active
                    ? "border-tenant-primary bg-tenant-primary text-tenant-primary-foreground"
                    : "border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground/80 hover:bg-tenant-background"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-4 xl:grid-cols-3">
          <form
            role="search"
            aria-label="Tìm theo mã đơn hàng"
            onSubmit={(event) => {
              event.preventDefault();
              const nextOrderNumber = orderSearchDraft.trim().toUpperCase();
              setAppliedOrderNumber(nextOrderNumber === "" ? null : nextOrderNumber);
              setOrdersPage(1);
            }}
            className="min-w-0 xl:col-span-1"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <label
                htmlFor="order-number-search"
                className="block text-xs font-medium leading-4 text-tenant-foreground"
              >
                Tìm theo mã đơn hàng
              </label>
              <div className="flex min-w-0 items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <input
                    id="order-number-search"
                    type="search"
                    value={orderSearchDraft}
                    onChange={(event) => setOrderSearchDraft(event.target.value)}
                    placeholder="ORD-..."
                    autoComplete="off"
                    className={`h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 focus:border-tenant-primary focus:outline-none focus:ring-2 focus:ring-tenant-primary ${showOrderSearchClear ? "pl-3 pr-12" : "px-3"}`}
                  />
                  {showOrderSearchClear && (
                    <button
                      type="button"
                      onClick={handleOrderSearchClear}
                      aria-label="Xóa tìm kiếm"
                      title="Xóa tìm kiếm"
                      className="absolute right-0.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-tenant-foreground/70 transition hover:bg-tenant-background hover:text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                    >
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md bg-tenant-primary px-4 text-sm font-medium text-tenant-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  Tìm
                </button>
              </div>
            </div>
            <p aria-live="polite" className="sr-only">
              {isOrderSearchActive && appliedOrderNumber
                ? `Đang lọc theo mã đơn hàng ${appliedOrderNumber}`
                : ""}
            </p>
          </form>
          <div className="min-w-0 xl:col-span-2">
            <button
              type="button"
              aria-expanded={filtersExpanded}
              aria-controls="order-secondary-filters"
              onClick={() => setFiltersExpanded((expanded) => !expanded)}
              className="inline-flex h-11 w-full items-center justify-between gap-2 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary sm:hidden"
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <span>Bộ lọc</span>
                {activeSecondaryFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-tenant-primary px-1.5 text-xs font-semibold text-tenant-primary-foreground">
                    {activeSecondaryFilterCount}
                  </span>
                )}
              </span>
              <span aria-hidden="true" className="text-xs text-tenant-foreground/70">
                {filtersExpanded ? "Thu gọn" : "Mở"}
              </span>
            </button>
            <div
              id="order-secondary-filters"
              className={`${filtersExpanded ? "block" : "hidden"} mt-2 min-w-0 sm:mt-0 sm:block`}
            >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium leading-4 text-tenant-foreground">
                Giao hàng
                <select
                  value={orderFilters.fulfillment_status ?? ""}
                  onChange={(event) =>
                    handleOrderFilterChange("fulfillment_status", event.target.value)
                  }
                  className="h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="">Tất cả</option>
                  {fulfillmentOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium leading-4 text-tenant-foreground">
                Thanh toán
                <select
                  value={orderFilters.financial_status ?? ""}
                  onChange={(event) =>
                    handleOrderFilterChange("financial_status", event.target.value)
                  }
                  className="h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="">Tất cả</option>
                  {financialOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium leading-4 text-tenant-foreground">
                Sắp xếp
                <select
                  value={orderFilters.sort ?? "newest"}
                  onChange={(event) => handleOrderSortChange(event.target.value)}
                  className="h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="newest">Mới nhất</option>
                  <option value="oldest">Cũ nhất</option>
                </select>
              </label>
            </div>
            {hasOrderFilters && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={handleOrderFiltersClear}
                  className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-tenant-foreground/10 bg-tenant-surface px-4 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  Xóa bộ lọc
                </button>
              </div>
            )}
            </div>
          </div>
        </div>
      </section>

      {orderFilterNoMatch ? (
        <div className="bg-tenant-surface rounded-lg border border-dashed border-tenant-foreground/10 px-6 py-16 text-center">
          <Package className="w-10 h-10 text-tenant-foreground/30 mx-auto mb-3" />
          <h2 className="font-semibold text-tenant-foreground">
            Không có đơn hàng phù hợp với bộ lọc
          </h2>
        </div>
      ) : orderSearchNotFound ? (
        <div className="bg-tenant-surface rounded-lg border border-dashed border-tenant-foreground/10 px-6 py-16 text-center">
          <Package className="w-10 h-10 text-tenant-foreground/30 mx-auto mb-3" />
          <h2 className="font-semibold text-tenant-foreground">
            Không tìm thấy đơn hàng theo mã này
          </h2>
        </div>
      ) : ordersQuery.isError &&
        (!ordersQuery.data || isCustomerOrderAccessError(ordersQuery.error)) ? (
        <div className="rounded-lg border border-dashed border-red-200 bg-red-50 px-6 py-16 text-center text-sm text-red-700">
          <p>Không thể tải lịch sử đơn hàng</p>
          <button
            type="button"
            onClick={() => ordersQuery.refetch()}
            className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            Thử lại
          </button>
        </div>
      ) : ordersLoading ? (
        <div aria-live="polite" className="flex items-center justify-center gap-2 py-10 text-sm text-tenant-foreground/70">
          <Loader2 className="w-5 h-5 animate-spin text-tenant-foreground" />
          Đang tải lịch sử đơn hàng
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-tenant-surface rounded-lg border border-dashed border-tenant-foreground/10 px-6 py-16 text-center">
          <Package className="w-10 h-10 text-tenant-foreground/30 mx-auto mb-3" />
          <h2 className="font-semibold text-tenant-foreground">Bạn chưa có đơn hàng nào</h2>
          <Link
            href="/collections"
            className="mt-4 inline-block rounded-md bg-tenant-primary px-4 py-2 text-sm font-medium text-tenant-primary-foreground"
          >
            Mua sắm ngay
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <OrderHistoryTable
            orders={orders}
            renderAction={(order) => {
              return (
                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-md bg-tenant-primary px-4 text-sm font-medium text-tenant-primary-foreground transition hover:bg-tenant-primary/90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-surface sm:w-auto"
                    >
                      Chi tiết
                    </button>
                  </DialogTrigger>
                  <DialogContent
                    style={getStorefrontThemeStyle(theme)}
                    className="app-light grid-cols-1 min-w-0 w-[calc(100vw-1rem)] max-w-[760px] max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-xl sm:rounded-xl bg-tenant-surface p-4 text-tenant-foreground shadow-xl sm:p-6 [&>button]:inline-flex [&>button]:h-10 [&>button]:w-10 [&>button]:items-center [&>button]:justify-center [&>button]:right-2 [&>button]:top-2 [&>button]:rounded-lg [&>button]:border [&>button]:border-tenant-primary/30 [&>button]:text-tenant-foreground [&>button]:hover:bg-tenant-primary/10 [&>button]:focus-visible:ring-2 [&>button]:focus-visible:ring-tenant-primary [&_button.border:not(.border-red-200):not(.border-tenant-primary)]:border-tenant-primary/40 [&_button.border:not(.border-red-200):not(.border-tenant-primary):not(:disabled)]:hover:bg-tenant-primary/10"
                  >
                    <DialogHeader className="min-w-0 text-left pr-12">
                      <DialogTitle>Chi tiết đơn hàng</DialogTitle>
                      <DialogDescription className="break-all text-tenant-foreground/70">Mã đơn {order.order_number}</DialogDescription>
                    </DialogHeader>
                    <div className="empty:hidden rounded-lg border border-tenant-foreground/10 bg-tenant-background p-3 [&_button]:whitespace-nowrap">
                      <OrderResumePaymentButton
                        order={order as CustomerOrderWithPayment}
                      />
                    </div>
                    <AccountOrderDetail order={order} />
                    <div className="empty:hidden border-t border-tenant-foreground/10 pt-3 [&_button]:whitespace-nowrap">
                      <OrderReceiptActions order={order} />
                    </div>
                  </DialogContent>
                </Dialog>
              );
            }}
          />
          {pageInfo && pageInfo.lastPage > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setOrdersPage((page) => Math.max(1, page - 1))}
                disabled={pageInfo.page <= 1}
                className="rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50"
              >
                Trước
              </button>
              <span className="text-sm text-tenant-foreground/70">
                Trang {pageInfo.page}/{pageInfo.lastPage}
              </span>
              <button
                type="button"
                onClick={() =>
                  setOrdersPage((page) => Math.min(pageInfo.lastPage, page + 1))
                }
                disabled={pageInfo.page >= pageInfo.lastPage}
                className="rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sau
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
