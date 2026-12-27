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

const NO_ORDER_FILTERS: CustomerOrderHistoryFilters = {};

export default function AccountOrdersPanel({ active, initialOrderNumber }: { active: boolean; initialOrderNumber: string | null }) {
  const { theme } = useStorefrontTheme();
  const [ordersPage, setOrdersPage] = useState(1);
  const [openOrderNumber, setOpenOrderNumber] = useState(initialOrderNumber);
  const [orderSearchDraft, setOrderSearchDraft] = useState(initialOrderNumber ?? "");
  const [appliedOrderNumber, setAppliedOrderNumber] = useState(initialOrderNumber);
  const ordersQuery = useCustomerOrderHistoryQuery(
    ordersPage,
    active,
    appliedOrderNumber,
    NO_ORDER_FILTERS,
  );
  const orders = ordersQuery.data?.orders ?? [];
  const pageInfo = ordersQuery.data?.pageInfo ?? null;
  const ordersLoading = ordersQuery.isLoading;
  const trimmedOrderSearch = orderSearchDraft.trim();
  const isOrderSearchActive = appliedOrderNumber !== null;
  const showOrderSearchClear = isOrderSearchActive || trimmedOrderSearch !== "";
  const orderSearchNotFound =
    isOrderSearchActive &&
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
        <div className="min-w-0 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3">
          <form
            role="search"
            aria-label="Tìm theo mã đơn hàng"
            onSubmit={(event) => {
              event.preventDefault();
              const nextOrderNumber = orderSearchDraft.trim().toUpperCase();
              setAppliedOrderNumber(nextOrderNumber === "" ? null : nextOrderNumber);
              setOrdersPage(1);
            }}
            className="min-w-0 sm:max-w-xl"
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
        </div>
      </section>

      {orderSearchNotFound ? (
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
            onOpenOrder={(order) => setOpenOrderNumber(order.order_number)}
            renderAction={(order) => {
              return (
                <Dialog
                  open={openOrderNumber === order.order_number}
                  onOpenChange={open => setOpenOrderNumber(current => open ? order.order_number : current === order.order_number ? null : current)}
                >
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
