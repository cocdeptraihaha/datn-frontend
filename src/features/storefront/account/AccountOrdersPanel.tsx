"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Package } from "lucide-react";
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

const toStatusOptions = (source: Record<string, { label: string }>) =>
  Object.entries(source).map(([value, meta]) => ({ value, label: meta.label }));

export default function AccountOrdersPanel({ active }: { active: boolean }) {
  const [ordersPage, setOrdersPage] = useState(1);
  const [orderSearchDraft, setOrderSearchDraft] = useState("");
  const [appliedOrderNumber, setAppliedOrderNumber] = useState<string | null>(null);
  const [orderFilters, setOrderFilters] = useState<CustomerOrderHistoryFilters>({});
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
  const hasStatusFilters = Boolean(
    orderFilters.status ||
      orderFilters.fulfillment_status ||
      orderFilters.financial_status,
  );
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

  const orderStatusOptions = toStatusOptions(ORDER_STATUS);
  const fulfillmentOptions = toStatusOptions(FULFILLMENT_STATUS);
  const financialOptions = toStatusOptions(FINANCIAL_STATUS);

  return (
    <>
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold text-tenant-foreground">Lịch sử đơn hàng</h2>
          {ordersQuery.isSuccess && (
            <p className="text-sm text-tenant-foreground/70">
              {ordersQuery.data?.pageInfo?.total ?? orders.length} đơn hàng
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-4 xl:grid-cols-3">
          <form
            role="search"
            aria-label="Tìm theo mã đơn hàng"
            onSubmit={(event) => {
              event.preventDefault();
              const nextOrderNumber = orderSearchDraft.trim().toUpperCase();
              setAppliedOrderNumber(nextOrderNumber === "" ? null : nextOrderNumber);
              setOrdersPage(1);
            }}
            className="min-w-0 space-y-4 xl:col-span-1"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="order-number-search"
                  className="mb-1 block text-sm font-medium text-tenant-foreground"
                >
                  Tìm theo mã đơn hàng
                </label>
                <input
                  id="order-number-search"
                  type="search"
                  value={orderSearchDraft}
                  onChange={(event) => setOrderSearchDraft(event.target.value)}
                  placeholder="ORD-..."
                  autoComplete="off"
                  className="min-h-11 w-full rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 focus:border-tenant-primary focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-11 rounded-md bg-tenant-primary px-4 text-sm font-medium text-tenant-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  Tìm
                </button>
                {(isOrderSearchActive || trimmedOrderSearch !== "") && (
                  <button
                    type="button"
                    onClick={handleOrderSearchClear}
                    className="min-h-11 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-4 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                  >
                    Xóa tìm kiếm
                  </button>
                )}
              </div>
            </div>
            <p aria-live="polite" className="sr-only">
              {isOrderSearchActive && appliedOrderNumber
                ? `Đang lọc theo mã đơn hàng ${appliedOrderNumber}`
                : ""}
            </p>
          </form>
          <div className="min-w-0 space-y-3 xl:col-span-2">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                Đơn hàng
                <select
                  value={orderFilters.status ?? ""}
                  onChange={(event) => handleOrderFilterChange("status", event.target.value)}
                  className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="">Tất cả</option>
                  {orderStatusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                Giao hàng
                <select
                  value={orderFilters.fulfillment_status ?? ""}
                  onChange={(event) =>
                    handleOrderFilterChange("fulfillment_status", event.target.value)
                  }
                  className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="">Tất cả</option>
                  {fulfillmentOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                Thanh toán
                <select
                  value={orderFilters.financial_status ?? ""}
                  onChange={(event) =>
                    handleOrderFilterChange("financial_status", event.target.value)
                  }
                  className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="">Tất cả</option>
                  {financialOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                Sắp xếp
                <select
                  value={orderFilters.sort ?? "newest"}
                  onChange={(event) => handleOrderSortChange(event.target.value)}
                  className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  <option value="newest">Mới nhất</option>
                  <option value="oldest">Cũ nhất</option>
                </select>
              </label>
            </div>
            {hasOrderFilters && (
              <div>
                <button
                  type="button"
                  onClick={handleOrderFiltersClear}
                  className="min-h-11 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-4 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                >
                  Xóa bộ lọc
                </button>
              </div>
            )}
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
            renderAction={(order) => (
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className="min-h-11 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                    >
                      Chi tiết
                    </button>
                  </DialogTrigger>
                  <DialogContent className="app-light max-h-[85dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto bg-tenant-surface text-tenant-foreground">
                    <DialogHeader>
                      <DialogTitle>Chi tiết đơn hàng</DialogTitle>
                      <DialogDescription className="text-tenant-foreground/70">Mã đơn {order.order_number}</DialogDescription>
                    </DialogHeader>
                    <AccountOrderDetail order={order} />
                  </DialogContent>
                </Dialog>
                <OrderResumePaymentButton
                  order={order as CustomerOrderWithPayment}
                />
                <OrderReceiptActions order={order} />
              </div>
            )}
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
