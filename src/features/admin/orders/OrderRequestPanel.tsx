"use client";

import { useState } from "react";
import { Loader2, MessageSquareText } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useOptionalAdminAccess } from "@/components/admin/paymentOperations";
import {
  useAdminOrderRequestsQuery,
  useDecideAdminOrderRequestMutation,
  type AdminOrderRequest,
} from "./useOrderRequests";

type RequestOrderItem = {
  id: number | string;
  product_name?: string;
  variant_title?: string | null;
  sku?: string | null;
};

const TYPE_LABELS: Record<string, string> = {
  return: "Trả hàng",
  refund: "Hoàn tiền",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
};

type ApiErrorLike = {
  response?: {
    data?: { message?: string; errors?: Record<string, string[] | string> };
  };
} | null;

const getErrorMessage = (error: unknown, fallback: string) => {
  const data = (error as ApiErrorLike)?.response?.data;
  if (typeof data?.message === "string" && data.message) return data.message;
  if (data?.errors) {
    for (const value of Object.values(data.errors)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first) return first;
    }
  }
  return fallback;
};

const itemLabel = (items: RequestOrderItem[] | undefined, orderItemId: number | string) => {
  const item = items?.find((row) => String(row.id) === String(orderItemId));
  if (!item) return `#${orderItemId}`;
  const name = item.product_name || `#${item.id}`;
  return item.variant_title ? `${name} (${item.variant_title})` : name;
};

function OrderRequestPanelVisible({
  orderId,
  items,
  disabled,
  canDecide,
}: {
  orderId: number | string;
  items?: RequestOrderItem[];
  disabled: boolean;
  canDecide: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<number | string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const requestsQuery = useAdminOrderRequestsQuery(orderId, true);
  const decisionMutation = useDecideAdminOrderRequestMutation(orderId);

  const decide = async (
    request: AdminOrderRequest,
    status: "approved" | "rejected",
  ) => {
    if (decidingId !== null || disabled || !canDecide) return;
    setDecidingId(request.id);
    setActionError(null);
    try {
      await decisionMutation.mutateAsync({
        requestId: request.id,
        status,
        decision_note: (notes[String(request.id)] ?? "").trim(),
      });
      setNotes((current) => ({ ...current, [String(request.id)]: "" }));
      toast.success(
        status === "approved" ? "Đã duyệt yêu cầu." : "Đã từ chối yêu cầu.",
      );
    } catch (error: unknown) {
      console.error("order request decision failed", error);
      const message = getErrorMessage(error, "Không thể lưu quyết định.");
      setActionError(message);
      toast.error(message);
    } finally {
      setDecidingId(null);
    }
  };

  const requests = requestsQuery.data ?? [];
  const pendingCount = requests.filter((request) => request.status === "pending").length;

  return (
    <section
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)]"
      aria-label="Yêu cầu từ khách"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
            <MessageSquareText className="h-3.5 w-3.5 text-[var(--app-primary)]" />
            Yêu cầu từ khách
          </h4>
          {pendingCount > 0 ? (
            <span
              data-testid="pending-request-badge"
              className="rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]"
            >
              {pendingCount} chờ duyệt
            </span>
          ) : null}
        </div>
        <button
          type="button"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((current) => !current)}
          className="min-h-10 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {open ? "Thu gọn" : "Xem yêu cầu"}
        </button>
      </div>

      {open ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-[var(--app-muted-foreground)]">
            Duyệt hoặc từ chối chỉ ghi nhận quyết định. Hoàn tiền và nhập kho được
            xử lý riêng theo luồng hiện có.
          </p>

          {requestsQuery.isLoading ? (
            <p className="flex items-center gap-2 text-xs text-[var(--app-muted-foreground)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang tải yêu cầu
            </p>
          ) : requestsQuery.isError ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]"
            >
              <p>Không thể tải yêu cầu từ khách.</p>
              <button
                type="button"
                onClick={() => void requestsQuery.refetch()}
                className="mt-2 rounded-md border border-[var(--app-danger-border)] px-2 py-1 text-xs font-semibold"
              >
                Thử lại
              </button>
            </div>
          ) : requests.length === 0 ? (
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Chưa có yêu cầu nào từ khách hàng.
            </p>
          ) : (
            <ul className="space-y-2">
              {requests.map((request) => {
                const busy = decidingId !== null || disabled;
                const requestItems =
                  Array.isArray(request.items) && request.items.length > 0
                    ? request.items
                        .map(
                          (line) =>
                            `${itemLabel(items, line.order_item_id)} × ${line.quantity}`,
                        )
                        .join(", ")
                    : null;
                return (
                  <li
                    key={String(request.id)}
                    className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--app-card-foreground)]">
                        {TYPE_LABELS[request.type] ?? request.type}
                      </span>
                      <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-card-foreground)]">
                        {STATUS_LABELS[request.status] ?? request.status}
                      </span>
                    </div>
                    {request.reason ? (
                      <p className="mt-1 text-[var(--app-muted-foreground)]">
                        {request.reason}
                      </p>
                    ) : null}
                    {requestItems ? (
                      <p className="mt-1 text-[var(--app-muted-foreground)]">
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
                      <p className="mt-1 text-[var(--app-muted-foreground)]">
                        Ghi chú quyết định: {request.decision_note}
                      </p>
                    ) : null}

                    {request.status === "pending" ? (
                      canDecide ? (
                        <div className="mt-2 space-y-2 border-t border-[var(--app-border)] pt-2">
                          <label
                            htmlFor={`order-request-note-${request.id}`}
                            className="block text-[11px] font-semibold text-[var(--app-muted-foreground)]"
                          >
                            Ghi chú quyết định
                          </label>
                          <textarea
                            id={`order-request-note-${request.id}`}
                            value={notes[String(request.id)] ?? ""}
                            onChange={(event) => {
                              setNotes((current) => ({
                                ...current,
                                [String(request.id)]: event.target.value,
                              }));
                              setActionError(null);
                            }}
                            rows={2}
                            disabled={busy}
                            className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-xs text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void decide(request, "approved")}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {decidingId === request.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : null}
                              Duyệt
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void decide(request, "rejected")}
                              className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)] disabled:cursor-not-allowed disabled:opacity-50"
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
          )}

          {actionError ? (
            <p role="alert" className="text-xs text-[var(--app-danger)]">
              {actionError}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export default function OrderRequestPanel(props: {
  orderId: number | string;
  items?: RequestOrderItem[];
  disabled?: boolean;
}) {
  const access = useOptionalAdminAccess();
  if (!access || !access.can("orders.view")) return null;
  return (
    <OrderRequestPanelVisible
      orderId={props.orderId}
      items={props.items}
      disabled={props.disabled ?? false}
      canDecide={access.can("orders.update_status")}
    />
  );
}
