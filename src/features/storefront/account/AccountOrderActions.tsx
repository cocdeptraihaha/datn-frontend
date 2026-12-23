"use client";

import { useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Loader2, Minus, Plus, Send, Undo2, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import {
  newCustomerRequestIdempotencyKey,
  useCancelCustomerOrderMutation,
  useCreateCustomerOrderRequestMutation,
  type CustomerHistoryOrder,
  type CustomerOrderActions,
  type CustomerOrderRequestItem,
} from "@/features/customer-orders/queries";
import { formatDateTime, formatMoney, parseVndAmount } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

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

const label = (map: Record<string, string>, value: unknown) => {
  const key = String(value ?? "").toLowerCase();
  if (map[key]) return map[key];
  return value ? String(value) : "—";
};

const friendlyStatus = (map: Record<string, string>, value: unknown) => {
  const key = String(value ?? "").toLowerCase();
  return map[key] ?? "Đang xử lý";
};

type ApiErrorLike = {
  response?: {
    status?: number;
    data?: { message?: string; errors?: Record<string, string[] | string> };
  };
} | null;

const isAmbiguousError = (error: unknown) => {
  const status = (error as ApiErrorLike)?.response?.status;
  return typeof status !== "number" || status === 0 || status >= 500;
};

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

const itemLabel = (order: CustomerHistoryOrder, orderItemId: number | string) => {
  const item = order.items?.find((row) => String(row.id) === String(orderItemId));
  if (!item) return `Sản phẩm #${orderItemId}`;
  return item.variant_title
    ? `${item.product_name} (${item.variant_title})`
    : item.product_name;
};

const describeItems = (
  order: CustomerHistoryOrder,
  items: CustomerOrderRequestItem[] | null | undefined,
) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items
    .map((line) => `${itemLabel(order, line.order_item_id)} × ${line.quantity}`)
    .join(", ");
};

type ReturnAttempt = { signature: string; key: string };
type RefundAttempt = { signature: string; key: string };

const secondaryActionClass = (active: boolean) =>
  `inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${
    active
      ? "border-tenant-primary bg-tenant-primary/10 text-tenant-foreground"
      : "border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground hover:bg-tenant-background"
  }`;

export default function AccountOrderActions({
  order,
  actions,
  leadingAction,
  showTracking = true,
}: {
  order: CustomerHistoryOrder;
  actions: CustomerOrderActions;
  leadingAction?: ReactNode;
  showTracking?: boolean;
}) {
  const queryClient = useQueryClient();
  const cancelMutation = useCancelCustomerOrderMutation();
  const requestMutation = useCreateCustomerOrderRequestMutation();

  const [pending, setPending] = useState<"cancel" | "return" | "refund" | null>(
    null,
  );
  const [panel, setPanel] = useState<"return" | "refund" | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelledOrderNumber, setCancelledOrderNumber] = useState<string | null>(
    null,
  );

  const [returnQuantities, setReturnQuantities] = useState<Record<string, string>>({});
  const [returnReason, setReturnReason] = useState("");
  const [returnError, setReturnError] = useState<string | null>(null);
  const returnAttemptRef = useRef<ReturnAttempt | null>(null);

  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundError, setRefundError] = useState<string | null>(null);
  const refundAttemptRef = useRef<RefundAttempt | null>(null);

  const cancelSucceeded = cancelledOrderNumber === order.order_number;
  const returnable = (
    Array.isArray(actions.returnable_items) ? actions.returnable_items : []
  ).filter((entry) => Math.max(0, Number(entry.quantity ?? 0)) > 0);
  const refundable = Math.max(0, Number(actions.refundable_dong ?? 0));

  const buildReturnItems = () => {
    const items: CustomerOrderRequestItem[] = [];
    let invalid = false;
    for (const entry of returnable) {
      const raw = (returnQuantities[String(entry.order_item_id)] ?? "0").trim();
      const quantity = Number(raw);
      const max = Math.max(0, Number(entry.quantity ?? 0));
      if (raw === "" || !Number.isInteger(quantity) || quantity < 0 || quantity > max) {
        invalid = true;
        continue;
      }
      if (quantity > 0) {
        items.push({ order_item_id: entry.order_item_id, quantity });
      }
    }
    items.sort((a, b) => Number(a.order_item_id) - Number(b.order_item_id));
    return { items, invalid };
  };

  const returnSelection = buildReturnItems();
  const returnValidation = returnSelection.invalid
    ? "Số lượng trả không hợp lệ."
    : returnSelection.items.length === 0
      ? "Chọn ít nhất một sản phẩm để trả."
      : returnReason.trim() === ""
        ? "Vui lòng nhập lý do trả hàng."
        : null;

  const parsedRefund = parseVndAmount(refundAmount);
  const refundValidation =
    parsedRefund === null || parsedRefund <= 0
      ? "Số tiền hoàn phải là số nguyên VND lớn hơn 0."
      : parsedRefund > refundable
        ? `Số tiền hoàn không được vượt quá ${formatMoney(refundable)}.`
        : refundReason.trim() === ""
          ? "Vui lòng nhập lý do hoàn tiền."
          : null;

  const handleCancel = async () => {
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

  const submitReturn = async () => {
    if (pending !== null) return;
    const { items, invalid } = buildReturnItems();
    const reason = returnReason.trim();
    if (invalid || items.length === 0 || reason === "") {
      setReturnError(returnValidation ?? "Vui lòng kiểm tra lại thông tin trả hàng.");
      return;
    }
    setPending("return");
    setReturnError(null);
    try {
      const signature = JSON.stringify({ type: "return", reason, items });
      if (!returnAttemptRef.current || returnAttemptRef.current.signature !== signature) {
        returnAttemptRef.current = {
          signature,
          key: newCustomerRequestIdempotencyKey(),
        };
      }
      await requestMutation.mutateAsync({
        orderNumber: order.order_number,
        type: "return",
        reason,
        items,
        idempotency_key: returnAttemptRef.current.key,
      });
      returnAttemptRef.current = null;
      setReturnQuantities({});
      setReturnReason("");
      setPanel(null);
      toast.success("Đã gửi yêu cầu trả hàng.");
    } catch (error: unknown) {
      console.error("customer return request failed", error);
      if (isAmbiguousError(error)) {
        const message =
          "Không xác nhận được phản hồi từ máy chủ. Bấm gửi lại để thử lại an toàn.";
        setReturnError(message);
        toast.error(message);
      } else {
        returnAttemptRef.current = null;
        const message = getErrorMessage(error, "Không thể gửi yêu cầu trả hàng.");
        setReturnError(message);
        toast.error(message);
      }
    } finally {
      setPending(null);
    }
  };

  const submitRefund = async () => {
    if (pending !== null) return;
    const amount = parseVndAmount(refundAmount);
    const reason = refundReason.trim();
    if (amount === null || amount <= 0 || amount > refundable || reason === "") {
      setRefundError(refundValidation ?? "Vui lòng kiểm tra lại thông tin hoàn tiền.");
      return;
    }
    setPending("refund");
    setRefundError(null);
    try {
      const signature = JSON.stringify({ type: "refund", reason, amount_dong: amount });
      if (!refundAttemptRef.current || refundAttemptRef.current.signature !== signature) {
        refundAttemptRef.current = {
          signature,
          key: newCustomerRequestIdempotencyKey(),
        };
      }
      await requestMutation.mutateAsync({
        orderNumber: order.order_number,
        type: "refund",
        reason,
        amount_dong: amount,
        idempotency_key: refundAttemptRef.current.key,
      });
      refundAttemptRef.current = null;
      setRefundAmount("");
      setRefundReason("");
      setPanel(null);
      toast.success("Đã gửi yêu cầu hoàn tiền.");
    } catch (error: unknown) {
      console.error("customer refund request failed", error);
      if (isAmbiguousError(error)) {
        const message =
          "Không xác nhận được phản hồi từ máy chủ. Bấm gửi lại để thử lại an toàn.";
        setRefundError(message);
        toast.error(message);
      } else {
        refundAttemptRef.current = null;
        const message = getErrorMessage(error, "Không thể gửi yêu cầu hoàn tiền.");
        setRefundError(message);
        toast.error(message);
      }
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        {leadingAction}
        {actions.can_cancel && !cancelSucceeded ? (
          <button
            type="button"
            onClick={() => void handleCancel()}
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
        {actions.can_request_return && returnable.length > 0 ? (
          <button
            type="button"
            aria-expanded={panel === "return"}
            onClick={() => {
              setPanel(panel === "return" ? null : "return");
              setReturnError(null);
            }}
            disabled={pending !== null}
            className={secondaryActionClass(panel === "return")}
          >
            <Undo2 aria-hidden="true" className="h-4 w-4" />
            Yêu cầu trả hàng
          </button>
        ) : null}
        {actions.can_request_refund && refundable > 0 ? (
          <button
            type="button"
            aria-expanded={panel === "refund"}
            onClick={() => {
              setPanel(panel === "refund" ? null : "refund");
              setRefundError(null);
              if (panel !== "refund") {
                setRefundAmount(refundable.toLocaleString("vi-VN"));
              }
            }}
            disabled={pending !== null}
            className={secondaryActionClass(panel === "refund")}
          >
            <Wallet aria-hidden="true" className="h-4 w-4" />
            Yêu cầu hoàn tiền
          </button>
        ) : null}
      </div>

      {cancelError ? (
        <p role="alert" className="text-sm text-red-700">
          {cancelError}
        </p>
      ) : null}

      {panel === "return" ? (
        <div className="space-y-3 rounded-lg border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4">
          <h4 className="text-sm font-semibold text-tenant-foreground">
            Yêu cầu trả hàng
          </h4>
          <div className="space-y-3">
            {returnable.map((entry) => {
              const remaining = Math.max(0, Number(entry.quantity ?? 0));
              const name = itemLabel(order, entry.order_item_id);
              const itemKey = String(entry.order_item_id);
              const rawQuantity = returnQuantities[itemKey] ?? "0";
              const trimmedQuantity = rawQuantity.trim();
              const parsedQuantity = Number(trimmedQuantity);
              const currentQuantity =
                trimmedQuantity !== "" &&
                Number.isInteger(parsedQuantity) &&
                parsedQuantity >= 0 &&
                parsedQuantity <= remaining
                  ? parsedQuantity
                  : 0;
              const updateQuantity = (value: number) => {
                setReturnQuantities((current) => ({
                  ...current,
                  [itemKey]: String(value),
                }));
                setReturnError(null);
              };
              const maxDescriptionId = `customer-return-max-${order.id}-${itemKey}`;
              return (
                <div key={itemKey} className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-tenant-foreground">
                    <span className="min-w-0 break-words font-medium">{name}</span>
                    <span
                      id={maxDescriptionId}
                      className="text-xs text-tenant-foreground/70"
                    >
                      Tối đa {remaining}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-tenant-foreground/80">
                      Số lượng trả
                    </span>
                    <div className="inline-flex max-w-full items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Giảm số lượng trả ${name}`}
                        onClick={() => updateQuantity(currentQuantity - 1)}
                        disabled={pending !== null || currentQuantity <= 0}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Minus aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={remaining}
                        step={1}
                        aria-label={`Số lượng trả ${name}`}
                        aria-describedby={maxDescriptionId}
                        value={rawQuantity}
                        onChange={(event) => {
                          setReturnQuantities((current) => ({
                            ...current,
                            [itemKey]: event.target.value,
                          }));
                          setReturnError(null);
                        }}
                        disabled={pending !== null}
                        className="h-11 w-16 min-w-0 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-2 text-center text-sm tabular-nums text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:opacity-60"
                      />
                      <button
                        type="button"
                        aria-label={`Tăng số lượng trả ${name}`}
                        onClick={() => updateQuantity(currentQuantity + 1)}
                        disabled={pending !== null || currentQuantity >= remaining}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <label
            htmlFor={`customer-return-reason-${order.id}`}
            className="block text-sm font-medium text-tenant-foreground"
          >
            Lý do trả hàng
          </label>
          <textarea
            id={`customer-return-reason-${order.id}`}
            value={returnReason}
            onChange={(event) => {
              setReturnReason(event.target.value);
              setReturnError(null);
            }}
            rows={2}
            disabled={pending !== null}
            placeholder="Mô tả tình trạng sản phẩm và lý do trả"
            className="min-h-20 w-full rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:opacity-60"
          />
          {returnError ? (
            <p role="alert" className="text-sm text-red-700">
              {returnError}
            </p>
          ) : returnValidation ? (
            <p className="text-sm text-tenant-foreground/70">{returnValidation}</p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPanel(null)}
              disabled={pending !== null}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:opacity-60 sm:w-auto"
            >
              <X aria-hidden="true" className="h-4 w-4" />
              Đóng
            </button>
            <button
              type="button"
              onClick={() => void submitReturn()}
              disabled={pending !== null || returnValidation !== null}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-tenant-primary px-3 py-2 text-sm font-semibold text-tenant-primary-foreground shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {pending === "return" ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Send aria-hidden="true" className="h-4 w-4" />
              )}
              {pending === "return" ? "Đang gửi..." : "Gửi yêu cầu trả hàng"}
            </button>
          </div>
        </div>
      ) : null}

      {panel === "refund" ? (
        <div className="space-y-3 rounded-lg border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4">
          <h4 className="text-sm font-semibold text-tenant-foreground">
            Yêu cầu hoàn tiền
          </h4>
          <p className="text-xs text-tenant-foreground/70">
            Có thể hoàn tối đa {formatMoney(refundable)}.
          </p>
          <label
            htmlFor={`customer-refund-amount-${order.id}`}
            className="block text-sm font-medium text-tenant-foreground"
          >
            Số tiền hoàn (VND)
          </label>
          <input
            id={`customer-refund-amount-${order.id}`}
            type="text"
            inputMode="numeric"
            value={refundAmount}
            onChange={(event) => {
              setRefundAmount(event.target.value);
              setRefundError(null);
            }}
            disabled={pending !== null}
            className="min-h-11 w-full rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:opacity-60"
          />
          <label
            htmlFor={`customer-refund-reason-${order.id}`}
            className="block text-sm font-medium text-tenant-foreground"
          >
            Lý do hoàn tiền
          </label>
          <textarea
            id={`customer-refund-reason-${order.id}`}
            value={refundReason}
            onChange={(event) => {
              setRefundReason(event.target.value);
              setRefundError(null);
            }}
            rows={2}
            disabled={pending !== null}
            placeholder="Mô tả lý do hoàn tiền"
            className="min-h-20 w-full rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:opacity-60"
          />
          {refundError ? (
            <p role="alert" className="text-sm text-red-700">
              {refundError}
            </p>
          ) : refundValidation ? (
            <p className="text-sm text-tenant-foreground/70">{refundValidation}</p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPanel(null)}
              disabled={pending !== null}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:opacity-60 sm:w-auto"
            >
              <X aria-hidden="true" className="h-4 w-4" />
              Đóng
            </button>
            <button
              type="button"
              onClick={() => void submitRefund()}
              disabled={pending !== null || refundValidation !== null}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-tenant-primary px-3 py-2 text-sm font-semibold text-tenant-primary-foreground shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {pending === "refund" ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Send aria-hidden="true" className="h-4 w-4" />
              )}
              {pending === "refund" ? "Đang gửi..." : "Gửi yêu cầu hoàn tiền"}
            </button>
          </div>
        </div>
      ) : null}

      {showTracking ? (
        <AccountOrderRequestTracking order={order} actions={actions} />
      ) : null}
    </div>
  );
}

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
    <section className="space-y-4 border-t border-tenant-foreground/10 pt-4">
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
                    {label(REQUEST_TYPE_LABELS, request.type)}
                  </span>
                  <span className="rounded-full border border-tenant-foreground/10 bg-tenant-background px-2 py-0.5 text-xs font-medium text-tenant-foreground/80">
                    {label(REQUEST_STATUS_LABELS, request.status)}
                  </span>
                </div>
                <p className="mt-1 break-words text-tenant-foreground/80">
                  {request.reason}
                </p>
                {Array.isArray(request.items) && request.items.length > 0 ? (
                  <p className="mt-1 text-xs text-tenant-foreground/70">
                    {describeItems(order, request.items)}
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
              const itemsText = describeItems(order, row.items);
              return (
                <li
                  key={String(row.id)}
                  className="py-2.5 text-xs text-tenant-foreground/80 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-tenant-foreground">
                      #{row.id}
                    </span>
                    <span className="rounded-full border border-tenant-foreground/10 bg-tenant-background px-2 py-0.5 font-medium">
                      {friendlyStatus(RETURN_STATUS_LABELS, row.status)}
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
              const itemsText = describeItems(order, row.items);
              return (
                <li
                  key={String(row.id)}
                  className="py-2.5 text-xs text-tenant-foreground/80 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold tabular-nums text-tenant-foreground">
                      {formatMoney(row.amount_dong ?? 0)}
                    </span>
                    <span className="rounded-full border border-tenant-foreground/10 bg-tenant-background px-2 py-0.5 font-medium">
                      {friendlyStatus(REFUND_STATUS_LABELS, row.status)}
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