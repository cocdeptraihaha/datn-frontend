"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useCancelCustomerOrderMutation,
  type CustomerHistoryOrder,
  type CustomerOrderActions,
  type CustomerOrderRequestItem,
} from "@/features/customer-orders/queries";
import { formatDateTime, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

type ApiErrorLike = {
  response?: {
    status?: number;
    data?: { message?: string };
  };
} | null;

const getErrorMessage = (error: unknown, fallback: string) => {
  const message = (error as ApiErrorLike)?.response?.data?.message;
  return typeof message === "string" && message ? message : fallback;
};

export default function AccountOrderActions({
  order,
  actions,
  leadingAction,
}: {
  order: CustomerHistoryOrder;
  actions: CustomerOrderActions;
  leadingAction?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const cancelMutation = useCancelCustomerOrderMutation();
  const [pending, setPending] = useState<"cancel" | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelledOrderNumber, setCancelledOrderNumber] = useState<string | null>(
    null,
  );

  const cancelSucceeded = cancelledOrderNumber === order.order_number;

  const handleCancelOrder = async () => {
    if (pending !== null || cancelSucceeded) return;
    if (!window.confirm(`Bạn có chắc muốn hủy đơn hàng ${order.order_number}?`)) {
      return;
    }
    setPending("cancel");
    setCancelError(null);
    try {
      await cancelMutation.mutateAsync(order.order_number);
      setCancelledOrderNumber(order.order_number);
      toast.success("Đã hủy đơn hàng.");
    } catch (error: unknown) {
      console.error("customer order cancel failed", error);
      const message = getErrorMessage(error, "Không thể hủy đơn hàng.");
      setCancelError(message);
      toast.error(message);
      await queryClient
        .invalidateQueries({ queryKey: queryKeys.customerOrders })
        .catch(() => undefined);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        {leadingAction}
        {actions.can_cancel && !cancelSucceeded ? (
          <button
            type="button"
            onClick={() => void handleCancelOrder()}
            disabled={pending !== null}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {pending === "cancel" ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Ban aria-hidden="true" className="h-4 w-4" />
            )}
            {pending === "cancel" ? "Đang hủy..." : "Hủy đơn hàng"}
          </button>
        ) : null}
        {cancelSucceeded ? (
          <p className="text-sm font-medium text-tenant-foreground sm:self-center">
            Đơn hàng đã hủy.
          </p>
        ) : null}
      </div>
      {cancelError ? (
        <p role="alert" className="text-sm text-red-700">
          {cancelError}
        </p>
      ) : null}
    </div>
  );
}

const REQUEST_TYPE_LABELS: Record<string, string> = {
  return: "Trả hàng",
  refund: "Hoàn tiền",
};

const REQUEST_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
};

const RETURN_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xử lý",
  requested: "Chờ xử lý",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
  restocked: "Đã nhập kho",
  completed: "Đã hoàn tất",
  returned: "Đã trả hàng",
  cancelled: "Đã hủy",
  canceled: "Đã hủy",
};

const REFUND_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xử lý",
  requested: "Chờ xử lý",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
  confirmed: "Đã hoàn tiền",
  refunded: "Đã hoàn tiền",
  completed: "Đã hoàn tiền",
  cancelled: "Đã hủy",
  canceled: "Đã hủy",
};

const legacyLabel = (map: Record<string, string>, value: unknown) => {
  const key = String(value ?? "").toLowerCase();
  if (map[key]) return map[key];
  return value ? String(value) : "—";
};

const legacyFriendlyStatus = (map: Record<string, string>, value: unknown) => {
  const key = String(value ?? "").toLowerCase();
  return map[key] ?? "Đang xử lý";
};

const legacyItemLabel = (
  order: CustomerHistoryOrder,
  orderItemId: number | string,
) => {
  const item = order.items?.find((row) => String(row.id) === String(orderItemId));
  if (!item) return `Sản phẩm #${orderItemId}`;
  return item.variant_title
    ? `${item.product_name} (${item.variant_title})`
    : item.product_name;
};

const legacyDescribeItems = (
  order: CustomerHistoryOrder,
  items: CustomerOrderRequestItem[] | null | undefined,
) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items
    .map((line) => `${legacyItemLabel(order, line.order_item_id)} × ${line.quantity}`)
    .join(", ");
};

export function AccountOrderRequestTracking({
  order,
  actions,
}: {
  order: CustomerHistoryOrder;
  actions: CustomerOrderActions;
}) {
  const requests = Array.isArray(actions.requests) ? actions.requests : [];
  const returns = Array.isArray(actions.returns) ? actions.returns : [];
  const refunds = Array.isArray(actions.refunds) ? actions.refunds : [];
  if (requests.length === 0 && returns.length === 0 && refunds.length === 0) {
    return null;
  }
  return (
    <section
      aria-label="Lịch sử yêu cầu cũ"
      className="space-y-4 rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4"
    >
      {requests.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-tenant-foreground">
            Yêu cầu của bạn
          </h4>
          <ul className="divide-y divide-tenant-foreground/10">
            {requests.map((request) => (
              <li
                key={String(request.id)}
                className="py-2.5 text-sm first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-tenant-foreground">
                    {legacyLabel(REQUEST_TYPE_LABELS, request.type)}
                  </span>
                  <span className="rounded-full border border-tenant-foreground/10 bg-tenant-surface px-2 py-0.5 text-xs font-medium text-tenant-foreground/80">
                    {legacyLabel(REQUEST_STATUS_LABELS, request.status)}
                  </span>
                </div>
                <p className="mt-1 break-words text-tenant-foreground/80">
                  {request.reason}
                </p>
                {Array.isArray(request.items) && request.items.length > 0 ? (
                  <p className="mt-1 text-xs text-tenant-foreground/70">
                    {legacyDescribeItems(order, request.items)}
                  </p>
                ) : null}
                {request.amount_dong !== undefined &&
                request.amount_dong !== null ? (
                  <p className="mt-1 text-xs tabular-nums text-tenant-foreground/70">
                    Số tiền: {formatMoney(request.amount_dong)}
                  </p>
                ) : null}
                {request.decision_note ? (
                  <p className="mt-1 text-xs text-tenant-foreground/70">
                    Ghi chú quyết định: {request.decision_note}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-tenant-foreground/70">
                  {formatDateTime(request.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {returns.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-tenant-foreground">
            Phiếu trả hàng
          </h4>
          <ul className="divide-y divide-tenant-foreground/10">
            {returns.map((row) => {
              const itemsText = legacyDescribeItems(order, row.items);
              return (
                <li
                  key={String(row.id)}
                  className="py-2.5 text-xs text-tenant-foreground/80 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-tenant-foreground">
                      #{row.id}
                    </span>
                    <span className="rounded-full border border-tenant-foreground/10 bg-tenant-surface px-2 py-0.5 font-medium">
                      {legacyFriendlyStatus(RETURN_STATUS_LABELS, row.status)}
                    </span>
                  </div>
                  {itemsText ? (
                    <p className="mt-1 break-words">{itemsText}</p>
                  ) : null}
                  {row.created_at ? (
                    <p className="mt-1 text-tenant-foreground/70">
                      {formatDateTime(row.created_at)}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {refunds.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-tenant-foreground">
            Hoàn tiền
          </h4>
          <ul className="divide-y divide-tenant-foreground/10">
            {refunds.map((row) => {
              const itemsText = legacyDescribeItems(order, row.items);
              return (
                <li
                  key={String(row.id)}
                  className="py-2.5 text-xs text-tenant-foreground/80 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold tabular-nums text-tenant-foreground">
                      {formatMoney(row.amount_dong ?? 0)}
                    </span>
                    <span className="rounded-full border border-tenant-foreground/10 bg-tenant-surface px-2 py-0.5 font-medium">
                      {legacyFriendlyStatus(REFUND_STATUS_LABELS, row.status)}
                    </span>
                  </div>
                  {itemsText ? (
                    <p className="mt-1 break-words">{itemsText}</p>
                  ) : null}
                  {row.created_at ? (
                    <p className="mt-1 text-tenant-foreground/70">
                      {formatDateTime(row.created_at)}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
