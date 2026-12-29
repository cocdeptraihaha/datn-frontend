"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  History,
  Loader2,
  PackageCheck,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import {
  getApiErrorMessage,
  isAfterSaleLinkedRefund,
  useOptionalAdminAccess,
  type RefundOrderLike,
} from "@/components/admin/paymentOperations";
import OrderRefundPanel from "@/components/admin/OrderRefundPanel";
import { formatDateTime, formatMoney } from "@/lib/format";
import AfterSalesReviewDialog from "@/features/admin/after-sales/AfterSalesReviewDialog";
import AfterSalesInspectDialog from "@/features/admin/after-sales/AfterSalesInspectDialog";
import AfterSalesRefundDialog from "@/features/admin/after-sales/AfterSalesRefundDialog";
import AfterSalesReplacementDialog from "@/features/admin/after-sales/AfterSalesReplacementDialog";
import {
  AFTER_SALES_EVENT_LABELS,
  afterSalesStatusLabel,
  afterSalesTypeLabel,
  approvedAmountDong,
  describeItems,
  isTerminalStatus,
  primaryActionForRow,
  refundType,
  requestCode,
  requestedAmountDong,
  type AfterSalesRowAction,
} from "@/features/admin/after-sales/after-sales-utils";
import { confirmExchangeDelivered } from "@/features/admin/after-sales/api";
import {
  AfterSalesStatusBadge,
  afterSalesPrimaryButtonClass,
  afterSalesSecondaryButtonClass,
} from "@/features/admin/after-sales/AfterSalesShared";
import type {
  AfterSalesHistoryEntry,
  AfterSalesRequestRow,
} from "@/features/admin/after-sales/types";
import {
  useAdminOrderRequestsQuery,
  useDecideAdminOrderRequestMutation,
  type AdminOrderRequest,
} from "./useOrderRequests";
import { useOrderAfterSalesQuery } from "./useOrderAfterSales";

type OrderRecord = Record<string, unknown>;
type Access = NonNullable<ReturnType<typeof useOptionalAdminAccess>>;
type Target = { action: AfterSalesRowAction; row: AfterSalesRequestRow };

const asRecordArray = (value: unknown): OrderRecord[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is OrderRecord =>
          typeof item === "object" && item !== null && !Array.isArray(item),
      )
    : [];

const orderItemsLabel = (
  orderItems: OrderRecord[],
  orderItemId: number | string,
) => {
  const item = orderItems.find((row) => String(row.id) === String(orderItemId));
  if (!item) return `#${orderItemId}`;
  const name = String(item.product_name || item.name || `#${orderItemId}`);
  const variant = String(item.variant_title || "").trim();
  return variant ? `${name} (${variant})` : name;
};

const latestHistory = (
  request: AfterSalesRequestRow,
): { label: string; time?: string } | null => {
  const entries: AfterSalesHistoryEntry[] = [
    ...(request.history ?? []),
    ...(request.timeline ?? []),
  ].filter(Boolean);
  if (entries.length === 0) return null;
  const sorted = entries.slice().sort((a, b) => {
    const left = a.created_at ? new Date(a.created_at).getTime() : 0;
    const right = b.created_at ? new Date(b.created_at).getTime() : 0;
    return right - left;
  });
  const latest = sorted[0];
  if (!latest) return null;
  const eventType = latest.event_type ? String(latest.event_type) : "";
  const label =
    latest.label ||
    AFTER_SALES_EVENT_LABELS[eventType] ||
    (latest.to_status ? afterSalesStatusLabel(latest.to_status) : "") ||
    (latest.status ? afterSalesStatusLabel(latest.status) : "") ||
    "Cập nhật";
  return {
    label,
    time: latest.created_at ? formatDateTime(latest.created_at) : undefined,
  };
};

const totalQuantity = (request: AfterSalesRequestRow): number => {
  const items = Array.isArray(request.items) ? request.items : [];
  return items.reduce((sum, item) => {
    const quantity = Number(item.quantity ?? 0);
    return sum + (Number.isFinite(quantity) && quantity > 0 ? quantity : 0);
  }, 0);
};

export default function OrderAfterSalesSection({
  order,
  disabled = false,
  onChanged,
}: {
  order: OrderRecord;
  disabled?: boolean;
  onChanged?: () => void | Promise<void>;
}) {
  const access = useOptionalAdminAccess();
  const orderId = order.id;
  if (!access || !access.tenantId || access.loading || access.switchingStoreId) return null;
  if (!access.can("returns.view") && !access.can("orders.view")) return null;
  if (orderId === null || orderId === undefined || orderId === "") return null;

  return (
    <OrderAfterSalesSectionContent
      key={`${access.tenantId}:${String(orderId)}`}
      order={order}
      orderId={orderId as number | string}
      access={access}
      disabled={disabled}
      onChanged={onChanged}
    />
  );
}

function OrderAfterSalesSectionContent({
  order,
  orderId,
  access,
  disabled,
  onChanged,
}: {
  order: OrderRecord;
  orderId: number | string;
  access: Access;
  disabled: boolean;
  onChanged?: () => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const tenantId = access.tenantId as string;
  const canViewReturns = access.can("returns.view");
  const canViewOrders = access.can("orders.view");
  const canProcess = access.can("returns.process");
  const canRestock = access.can("returns.restock");
  const canDecideLegacy = access.can("orders.update_status");
  const isOwner = access.role === "owner";

  const [legacyChoice, setLegacyChoice] = useState<{ key: string; open: boolean } | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | number | null>(null);
  const [legacyNotes, setLegacyNotes] = useState<Record<string, string>>({});
  const [decidingLegacyId, setDecidingLegacyId] = useState<
    string | number | null
  >(null);
  const [legacyError, setLegacyError] = useState<string | null>(null);

  const afterSalesQuery = useOrderAfterSalesQuery(
    tenantId,
    orderId,
    canViewReturns,
  );
  const legacyRequestsQuery = useAdminOrderRequestsQuery(
    orderId,
    canViewOrders,
    tenantId,
  );
  const legacyDecisionMutation = useDecideAdminOrderRequestMutation(
    orderId,
    tenantId,
  );

  const newRequests = afterSalesQuery.data ?? [];
  const legacyRequests = legacyRequestsQuery.data ?? [];
  const refunds = Array.isArray(order.refunds)
    ? (order.refunds as RefundOrderLike["refunds"])
    : [];
  const unlinkedRefundCount = (refunds ?? []).filter(
    (row) => !isAfterSaleLinkedRefund(row),
  ).length;
  // Immediately expose a newly created cancellation obligation. Other
  // historical refund panels retain the existing collapsed-by-default UX.
  const outstandingCancellation = (refunds ?? []).find(
    (row) => row.is_cancellation_refund === true && ["pending", "approved"].includes(String(row.status)),
  );
  const legacyKey = `${String(orderId)}:${outstandingCancellation?.id ?? ""}`;
  const legacyOpen = legacyChoice?.key === legacyKey ? legacyChoice.open : Boolean(outstandingCancellation);
  const legacyReturns = asRecordArray(order.returns);
  const orderItems = asRecordArray(order.items);
  const showAfterSalesError = canViewReturns && afterSalesQuery.isError;
  const showLegacyError = canViewOrders && legacyRequestsQuery.isError;
  const hasLegacy =
    legacyRequests.length > 0 ||
    unlinkedRefundCount > 0 ||
    legacyReturns.length > 0 ||
    showLegacyError;

  if (newRequests.length === 0 && !hasLegacy && !showAfterSalesError) {
    return null;
  }

  const pendingLegacyCount = legacyRequests.filter(
    (request) => request.status === "pending",
  ).length;
  const activeNewCount = newRequests.filter(
    (request) => !isTerminalStatus(request.status),
  ).length;

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "after-sales"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-order-detail"] }),
    ]);
    await onChanged?.();
  };

  const completeReplacement = async (row: AfterSalesRequestRow) => {
    if (busyRowId !== null || disabled) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("Xác nhận đã giao hàng thay thế thành công?")
    ) {
      return;
    }
    setBusyRowId(row.id);
    try {
      await confirmExchangeDelivered(row.id, tenantId);
      toast.success("Đã hoàn tất yêu cầu đổi hàng.");
      await refreshAll();
    } catch (error: unknown) {
      console.error("[order-after-sales] confirm exchange delivered failed", error);
      toast.error(
        getApiErrorMessage(error, "Không thể hoàn tất yêu cầu đổi hàng."),
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleAction = (action: AfterSalesRowAction, row: AfterSalesRequestRow) => {
    if (action === "complete_replacement") {
      void completeReplacement(row);
      return;
    }
    if (action === "refund" && !isOwner) return;
    setTarget({ action, row });
  };

  const decideLegacy = async (
    request: AdminOrderRequest,
    status: "approved" | "rejected",
  ) => {
    if (decidingLegacyId !== null || disabled || !canDecideLegacy) return;
    setDecidingLegacyId(request.id);
    setLegacyError(null);
    try {
      await legacyDecisionMutation.mutateAsync({
        requestId: request.id,
        status,
        decision_note: (legacyNotes[String(request.id)] ?? "").trim(),
      });
      setLegacyNotes((current) => ({
        ...current,
        [String(request.id)]: "",
      }));
      toast.success(
        status === "approved"
          ? "Đã duyệt yêu cầu."
          : "Đã từ chối yêu cầu.",
      );
    } catch (error: unknown) {
      console.error("order request decision failed", error);
      const message = getApiErrorMessage(error, "Không thể lưu quyết định.");
      setLegacyError(message);
      toast.error(message);
    } finally {
      setDecidingLegacyId(null);
    }
  };

  const summaryParts: string[] = [];
  if (legacyRequests.length > 0) {
    summaryParts.push(`${legacyRequests.length} yêu cầu cũ`);
  }
  if (unlinkedRefundCount > 0) {
    summaryParts.push(`${unlinkedRefundCount} hoàn tiền thủ công`);
  }
  if (legacyReturns.length > 0) {
    summaryParts.push(`${legacyReturns.length} phiếu trả hàng cũ`);
  }

  return (
    <section
      aria-label="Đổi trả / Hoàn tiền của đơn hàng"
      className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--app-border)] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Đổi trả / Hoàn tiền</span>
            {newRequests.length > 0 ? (
              <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-muted-foreground)]">
                {newRequests.length} yêu cầu
              </span>
            ) : null}
            {activeNewCount > 0 ? (
              <span className="rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]">
                {activeNewCount} đang xử lý
              </span>
            ) : null}
          </h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
            Các yêu cầu đổi hàng, trả hàng và hoàn tiền gắn với đúng đơn này.
          </p>
        </div>
        {canViewReturns ? (
          <Link
            href={`/admin/after-sales?order_id=${encodeURIComponent(String(orderId))}`}
            className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            Mở trang đổi trả
          </Link>
        ) : null}
      </div>

      {newRequests.length > 0 ? (
        <ul className="divide-y divide-[var(--app-border)]">
          {newRequests.map((row) => {
            const primary = primaryActionForRow(row, { canProcess, isOwner });
            const isRefund = refundType(row.type);
            const requested = requestedAmountDong(row);
            const approved = approvedAmountDong(row);
            const qty = totalQuantity(row);
            const latest = latestHistory(row);
            const rowBusy =
              busyRowId !== null && String(busyRowId) === String(row.id);
            return (
              <li
                key={String(row.id)}
                data-testid={`order-after-sales-row-${String(row.id)}`}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-5"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--app-card-foreground)]">
                      {requestCode(row)}
                    </span>
                    <span className="text-xs font-medium text-[var(--app-muted-foreground)]">
                      {afterSalesTypeLabel(row.type)}
                    </span>
                    <AfterSalesStatusBadge status={row.status} />
                  </div>
                  <p className="break-words text-xs leading-relaxed text-[var(--app-card-foreground)]">
                    <span className="font-semibold text-[var(--app-muted-foreground)]">
                      Sản phẩm:{" "}
                    </span>
                    {describeItems(row.items) ?? "—"}
                    {qty > 0 ? (
                      <span className="text-[var(--app-muted-foreground)]">
                        {" "}
                        · Tổng SL: {qty}
                      </span>
                    ) : null}
                  </p>
                  {isRefund ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span>
                        <span className="text-[var(--app-muted-foreground)]">
                          Yêu cầu hoàn:{" "}
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--app-card-foreground)]">
                          {requested > 0 ? formatMoney(requested) : "—"}
                        </span>
                      </span>
                      {approved > 0 && approved !== requested ? (
                        <span>
                          <span className="text-[var(--app-muted-foreground)]">
                            Đã duyệt:{" "}
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--app-primary)]">
                            {formatMoney(approved)}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--app-muted-foreground)]">
                      Đổi hàng ngang giá · Không phát sinh hoàn tiền
                    </p>
                  )}
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--app-muted-foreground)]">
                    <PackageCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Tiến độ: {afterSalesStatusLabel(row.status)}</span>
                    {latest ? (
                      <span>
                        · {latest.label}
                        {latest.time ? ` · ${latest.time}` : ""}
                      </span>
                    ) : row.created_at ? (
                      <span>· Tạo lúc {formatDateTime(row.created_at)}</span>
                    ) : null}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <button
                    type="button"
                    disabled={disabled || rowBusy}
                    onClick={() => handleAction(primary.action, row)}
                    className={`${
                      primary.action === "detail"
                        ? afterSalesSecondaryButtonClass
                        : afterSalesPrimaryButtonClass
                    } w-full sm:w-auto`}
                  >
                    {rowBusy ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    {primary.label}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {showAfterSalesError ? (
        <div
          role="alert"
          className="border-t border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-xs text-[var(--app-danger)] sm:px-5"
        >
          <p className="font-semibold">
            Không tải được yêu cầu đổi trả / hoàn tiền.
          </p>
          <p className="mt-1">
            {getApiErrorMessage(
              afterSalesQuery.error,
              "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void afterSalesQuery.refetch()}
            className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)]"
          >
            Thử lại
          </button>
        </div>
      ) : null}

      {hasLegacy ? (
        <div className="border-t border-[var(--app-border)]">
          <button
            type="button"
            data-testid="legacy-order-panel-toggle"
            aria-expanded={legacyOpen}
            onClick={() => setLegacyChoice({ key: legacyKey, open: !legacyOpen })}
            className="flex min-h-12 w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--app-focus)] sm:px-5"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-semibold text-[var(--app-card-foreground)]">
              <History
                className="h-3.5 w-3.5 shrink-0 text-[var(--app-muted-foreground)]"
                aria-hidden="true"
              />
              <span>Yêu cầu cũ &amp; hoàn tiền thủ công</span>
              {pendingLegacyCount > 0 ? (
                <span
                  data-testid="pending-request-badge"
                  className="rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]"
                >
                  {pendingLegacyCount} chờ duyệt
                </span>
              ) : null}
              {summaryParts.length > 0 ? (
                <span className="text-[11px] font-normal text-[var(--app-muted-foreground)]">
                  {summaryParts.join(" · ")}
                </span>
              ) : null}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[var(--app-muted-foreground)] transition-transform ${
                legacyOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {legacyOpen ? (
            <div className="space-y-4 border-t border-[var(--app-border)] bg-[var(--app-muted)]/40 p-4 sm:p-5">
              {legacyRequestsQuery.isLoading ? (
                <p className="flex items-center gap-2 text-xs text-[var(--app-muted-foreground)]">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Đang tải yêu cầu cũ
                </p>
              ) : null}

              {showLegacyError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]"
                >
                  <p>Không thể tải yêu cầu cũ từ khách.</p>
                  <button
                    type="button"
                    onClick={() => void legacyRequestsQuery.refetch()}
                    className="mt-2 rounded-md border border-[var(--app-danger-border)] bg-[var(--app-card)] px-2 py-1 text-xs font-semibold"
                  >
                    Thử lại
                  </button>
                </div>
              ) : null}

              {legacyRequests.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
                    Yêu cầu cũ từ khách
                  </p>
                  <ul className="space-y-2">
                    {legacyRequests.map((request) => {
                      const busy = decidingLegacyId !== null || disabled;
                      const requestItems =
                        Array.isArray(request.items) &&
                        request.items.length > 0
                          ? request.items
                              .map(
                                (line) =>
                                  `${orderItemsLabel(
                                    orderItems,
                                    line.order_item_id,
                                  )} × ${line.quantity}`,
                              )
                              .join(", ")
                          : null;
                      return (
                        <li
                          key={String(request.id)}
                          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--app-card-foreground)]">
                              {request.type === "return"
                                ? "Trả hàng"
                                : request.type === "refund"
                                  ? "Hoàn tiền"
                                  : request.type}
                            </span>
                            <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-card-foreground)]">
                              {request.status === "pending"
                                ? "Chờ duyệt"
                                : request.status === "approved"
                                  ? "Đã duyệt"
                                  : request.status === "rejected"
                                    ? "Đã từ chối"
                                    : request.status}
                            </span>
                          </div>
                          {request.reason ? (
                            <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
                              {request.reason}
                            </p>
                          ) : null}
                          {requestItems ? (
                            <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
                              {requestItems}
                            </p>
                          ) : null}
                          {request.amount_dong !== undefined &&
                          request.amount_dong !== null ? (
                            <p className="mt-1 font-semibold tabular-nums text-[var(--app-card-foreground)]">
                              Số tiền: {formatMoney(request.amount_dong)}
                            </p>
                          ) : null}
                          {request.created_at ? (
                            <p className="mt-1 text-[11px] text-[var(--app-muted-foreground)]">
                              {formatDateTime(request.created_at)}
                            </p>
                          ) : null}
                          {request.decision_note ? (
                            <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
                              Ghi chú quyết định: {request.decision_note}
                            </p>
                          ) : null}

                          {request.status === "pending" ? (
                            canDecideLegacy ? (
                              <div className="mt-2 space-y-2 border-t border-[var(--app-border)] pt-2">
                                <label
                                  htmlFor={`order-request-note-${request.id}`}
                                  className="block text-[11px] font-semibold text-[var(--app-muted-foreground)]"
                                >
                                  Ghi chú quyết định
                                </label>
                                <textarea
                                  id={`order-request-note-${request.id}`}
                                  value={legacyNotes[String(request.id)] ?? ""}
                                  onChange={(event) => {
                                    setLegacyNotes((current) => ({
                                      ...current,
                                      [String(request.id)]: event.target.value,
                                    }));
                                    setLegacyError(null);
                                  }}
                                  rows={2}
                                  disabled={busy}
                                  className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-xs text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                                />
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void decideLegacy(request, "approved")
                                    }
                                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {decidingLegacyId === request.id ? (
                                      <Loader2
                                        className="h-3.5 w-3.5 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                    Duyệt
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void decideLegacy(request, "rejected")
                                    }
                                    className="inline-flex min-h-10 items-center rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)] disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Từ chối
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="mt-2 border-t border-[var(--app-border)] pt-2 text-[11px] text-[var(--app-muted-foreground)]">
                                Bạn không có quyền quyết định yêu cầu này.
                              </p>
                            )
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {legacyError ? (
                <p role="alert" className="text-xs text-[var(--app-danger)]">
                  {legacyError}
                </p>
              ) : null}

              {unlinkedRefundCount > 0 ? (
                <OrderRefundPanel
                  order={order as unknown as RefundOrderLike}
                  onChanged={refreshAll}
                />
              ) : null}

              {legacyReturns.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
                    Phiếu trả hàng cũ
                  </p>
                  <ul className="space-y-2">
                    {legacyReturns.map((ret, index) => {
                      const images = Array.isArray(ret.images)
                        ? (ret.images as Array<{ id?: number | string; url?: string }>)
                        : [];
                      return (
                        <li
                          key={String(ret.id ?? `return-${index}`)}
                          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="break-words text-[var(--app-card-foreground)]">
                              {String(ret.reason ?? "Trả hàng")}
                            </span>
                            <span className="font-medium text-[var(--app-card-foreground)]">
                              {String(ret.status ?? "—")}
                            </span>
                          </div>
                          {images.length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {images.map((image, imageIndex) =>
                                image.url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    key={String(image.id ?? imageIndex)}
                                    src={image.url}
                                    alt="Ảnh đổi trả"
                                    className="h-16 w-16 rounded-md border border-[var(--app-border)] object-cover"
                                  />
                                ) : null,
                              )}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {(target?.action === "review" || target?.action === "detail") && (
        <AfterSalesReviewDialog
          tenantId={tenantId}
          request={target.row}
          canProcess={canProcess}
          isOwner={isOwner}
          onClose={() => setTarget(null)}
          onChanged={refreshAll}
        />
      )}
      {target?.action === "receive" ? (
        <AfterSalesInspectDialog
          tenantId={tenantId}
          request={target.row}
          canRestock={canRestock}
          onClose={() => setTarget(null)}
          onChanged={refreshAll}
        />
      ) : null}
      {target?.action === "refund" && isOwner ? (
        <AfterSalesRefundDialog
          tenantId={tenantId}
          request={target.row}
          onClose={() => setTarget(null)}
          onChanged={refreshAll}
        />
      ) : null}
      {target?.action === "replacement" ? (
        <AfterSalesReplacementDialog
          tenantId={tenantId}
          request={target.row}
          isOwner={isOwner}
          onClose={() => setTarget(null)}
          onChanged={refreshAll}
        />
      ) : null}
    </section>
  );
}
