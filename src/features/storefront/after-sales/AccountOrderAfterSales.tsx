"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";
import {
  afterSalesBlockerMessages,
  type AfterSalesRequestRow,
  type AfterSalesSubmitPayload,
  type AfterSalesType,
} from "@/lib/afterSalesApi";
import { formatDateTime, formatMoney } from "@/lib/format";
import AfterSalesForm from "./AfterSalesForm";
import AfterSalesTracker from "./AfterSalesTracker";
import {
  AFTER_SALES_TYPES,
  afterSalesEligibilityModeNote,
  isAfterSalesRefundType,
} from "./afterSales";
import {
  newAfterSalesIdempotencyKey,
  uploadEvidenceFile,
  useAfterSalesEligibilityQuery,
  useAfterSalesListQuery,
  useAfterSalesOptionsQuery,
  useCancelAfterSalesRequestMutation,
  useCreateAfterSalesRequestMutation,
  useLoadAfterSalesDetail,
  useRespondAfterSalesConversionMutation,
  useUpdateAfterSalesBankMutation,
  useUpdateAfterSalesShipmentMutation,
} from "./useAfterSales";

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

type SubmitAttempt = {
  signature: string;
  key: string;
  evidenceIds: Array<number | string>;
};

const secondaryActionClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

const primaryActionClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-background disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

const retryButtonClass =
  "mt-2 inline-flex min-h-9 items-center gap-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-tenant-primary";

function RetryAlert({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
    >
      <p>{message}</p>
      <button type="button" onClick={onRetry} className={retryButtonClass}>
        <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
        Thử lại
      </button>
    </div>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3 text-sm text-tenant-foreground/70">
      {children}
    </div>
  );
}

export default function AccountOrderAfterSales({
  order,
}: {
  order: CustomerHistoryOrder;
}) {
  const eligibilityQuery = useAfterSalesEligibilityQuery(order.order_number);
  const listQuery = useAfterSalesListQuery(order.order_number);
  const createRequestMutation = useCreateAfterSalesRequestMutation(
    order.order_number,
  );
  const loadDetail = useLoadAfterSalesDetail();
  const cancelMutation = useCancelAfterSalesRequestMutation();
  const bankMutation = useUpdateAfterSalesBankMutation();
  const shipmentMutation = useUpdateAfterSalesShipmentMutation();
  const conversionMutation = useRespondAfterSalesConversionMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const attemptRef = useRef<SubmitAttempt | null>(null);

  const optionsQuery = useAfterSalesOptionsQuery(order.order_number, formOpen);
  const formOptions = useMemo(() => {
    const data = optionsQuery.data;
    if (!data) return null;
    if ((data.addresses ?? []).length > 0) return data;
    const shipping = order.shipping_address;
    const street = shipping?.address?.trim() ?? "";
    const city = (shipping?.city ?? shipping?.district ?? "").trim();
    if (!street || !city) return data;
    return {
      ...data,
      addresses: [
        {
          id: "order-shipping-address",
          name: shipping?.name ?? order.customer_name ?? "",
          phone: shipping?.phone ?? order.customer_phone ?? "",
          street,
          ward: shipping?.ward ?? "",
          city,
          is_default: true,
        },
      ],
    };
  }, [optionsQuery.data, order]);

  const eligibility = eligibilityQuery.data;
  const eligible = Boolean(eligibility?.eligible);
  const rawEligibleTypes = Array.isArray(eligibility?.eligible_types)
    ? eligibility.eligible_types
    : [];
  const eligibleTypes: AfterSalesType[] = rawEligibleTypes.filter(
    (value): value is AfterSalesType =>
      AFTER_SALES_TYPES.some((option) => option.value === value),
  );
  const canCreate = eligible && eligibleTypes.length > 0;
  const modeNote = afterSalesEligibilityModeNote(eligibility?.mode);
  const cancelledRefund = eligibility?.mode === "cancelled_refund";
  const deadline = eligibility?.eligible_until ?? null;
  const refundableDong = Math.max(
    0,
    Number(eligibility?.order?.refundable_dong ?? 0),
  );
  const showRefundCap =
    eligible &&
    (cancelledRefund || eligibleTypes.some((type) => isAfterSalesRefundType(type)));
  const blockers = eligibility?.blockers ?? [];
  const blockerMessages = afterSalesBlockerMessages(blockers);
  const eligibilityItems = eligibility?.items ?? [];
  const allItemsInRequests =
    blockers.includes("no_eligible_items") &&
    blockers.every((blocker) =>
      blocker === "no_eligible_items" || blocker === "no_refundable_amount",
    ) &&
    eligibilityItems.length > 0 &&
    eligibilityItems.every((item) =>
      Number(item.purchased_quantity) > 0 &&
      Number(item.eligible_quantity) === 0 &&
      Number(item.in_progress_quantity ?? 0) + Number(item.processed_quantity ?? 0) >=
        Number(item.purchased_quantity),
    );
  const processingRequests =
    allItemsInRequests && eligibilityItems.some((item) => Number(item.in_progress_quantity) > 0);
  const resolvedRequests = allItemsInRequests && !processingRequests;
  const createLabel = cancelledRefund
    ? "Yêu cầu hoàn tiền"
    : "Đổi trả / Hoàn tiền";

  const requests: AfterSalesRequestRow[] = listQuery.data ?? [];

  const openForm = () => {
    setSubmitError(null);
    attemptRef.current = null;
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setSubmitError(null);
    attemptRef.current = null;
  };

  const handleSubmitAfterSales = async (
    payload: AfterSalesSubmitPayload,
    evidence: { images: File[]; video: File | null },
  ) => {
    if (createRequestMutation.isPending) return;
    setSubmitError(null);
    const files = [
      ...evidence.images,
      ...(evidence.video ? [evidence.video] : []),
    ];
    const signature = JSON.stringify({
      payload,
      files: files.map((file) => `${file.name}:${file.size}`),
    });
    if (!attemptRef.current || attemptRef.current.signature !== signature) {
      attemptRef.current = {
        signature,
        key: newAfterSalesIdempotencyKey(),
        evidenceIds: [],
      };
    }
    try {
      const attempt = attemptRef.current;
      for (
        let index = attempt.evidenceIds.length;
        index < files.length;
        index += 1
      ) {
        const uploaded = await uploadEvidenceFile(files[index]);
        attempt.evidenceIds.push(uploaded.id);
      }
      await createRequestMutation.mutateAsync({
        payload,
        idempotencyKey: attempt.key,
        evidenceIds: attempt.evidenceIds,
      });
      attemptRef.current = null;
      setFormOpen(false);
      toast.success("Đã gửi yêu cầu đổi trả / hoàn tiền.");
    } catch (error: unknown) {
      console.error("customer after-sales request failed", error);
      if (isAmbiguousError(error)) {
        const message =
          "Không xác nhận được phản hồi từ máy chủ. Bấm gửi lại để thử lại an toàn.";
        setSubmitError(message);
        toast.error(message);
      } else {
        attemptRef.current = null;
        const message = getErrorMessage(error, "Không thể gửi yêu cầu.");
        setSubmitError(message);
        toast.error(message);
      }
    }
  };

  const runWithBusy = async <T,>(
    id: string | number,
    action: () => Promise<T>,
  ): Promise<T> => {
    setBusyId(id);
    try {
      return await action();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-label="Đổi trả / Hoàn tiền"
      className="space-y-3 rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-tenant-foreground">
            <Undo2 aria-hidden="true" className="h-4 w-4 text-tenant-primary" />
            Đổi trả / Hoàn tiền
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-tenant-foreground/70">
            Theo dõi yêu cầu đổi hàng, trả hàng và hoàn tiền của đơn này.
          </p>
        </div>
      </div>

      {eligibilityQuery.isLoading ? (
        <Panel>
          <Loader2
            aria-hidden="true"
            className="h-4 w-4 animate-spin text-tenant-foreground"
          />
          Đang kiểm tra điều kiện đổi trả / hoàn tiền
        </Panel>
      ) : eligibilityQuery.isError || !eligibility ? (
        <RetryAlert
          message="Không thể kiểm tra điều kiện đổi trả / hoàn tiền."
          onRetry={() => void eligibilityQuery.refetch()}
        />
      ) : canCreate ? (
        <div className="space-y-3 rounded-lg border border-tenant-primary/20 bg-tenant-surface p-3">
          {modeNote ? (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs leading-relaxed text-amber-900">
              {modeNote}
            </p>
          ) : null}
          <ul className="space-y-1.5 text-xs text-tenant-foreground/80">
            {deadline ? (
              <li className="flex items-start gap-1.5">
                <Clock
                  aria-hidden="true"
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tenant-primary"
                />
                <span>
                  Có thể gửi yêu cầu đến hết{" "}
                  <span className="font-semibold text-tenant-foreground">
                    {formatDateTime(deadline)}
                  </span>
                </span>
              </li>
            ) : null}
            {showRefundCap ? (
              <li className="flex items-start gap-1.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tenant-primary"
                />
                <span>
                  Hạn mức hoàn tối đa:{" "}
                  <span className="font-semibold tabular-nums text-tenant-foreground">
                    {formatMoney(refundableDong)}
                  </span>
                </span>
              </li>
            ) : null}
          </ul>
          {!formOpen ? (
            <button
              type="button"
              onClick={openForm}
              aria-expanded={formOpen}
              className={primaryActionClass}
            >
              <Undo2 aria-hidden="true" className="h-4 w-4" />
              {createLabel}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3">
          <p className="flex items-start gap-2 text-sm font-medium text-tenant-foreground">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            />
            {processingRequests
              ? "Đã có yêu cầu đổi trả / hoàn tiền đang được xử lý"
              : resolvedRequests
                ? "Sản phẩm trong đơn đã được xử lý đổi trả / hoàn tiền"
                : "Chưa thể gửi yêu cầu đổi trả / hoàn tiền"}
          </p>
          {allItemsInRequests ? (
            <p className="text-xs leading-relaxed text-tenant-foreground/80">
              {processingRequests
                ? "Các sản phẩm đã nằm trong yêu cầu bên dưới. Theo dõi trạng thái tại đây."
                : "Xem kết quả xử lý trong lịch sử bên dưới."}
            </p>
          ) : blockerMessages.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-tenant-foreground/80">
              {blockerMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs leading-relaxed text-tenant-foreground/80">
              Đơn hàng chưa đủ điều kiện gửi yêu cầu đổi trả / hoàn tiền.
            </p>
          )}
          {requests.length > 0 && !allItemsInRequests ? (
            <p className="text-xs leading-relaxed text-tenant-foreground/70">
              Các yêu cầu đã gửi trước đó vẫn được lưu trong lịch sử bên dưới.
            </p>
          ) : null}
        </div>
      )}

      {formOpen && canCreate ? (
        optionsQuery.isLoading ? (
          <Panel>
            <Loader2
              aria-hidden="true"
              className="h-4 w-4 animate-spin text-tenant-foreground"
            />
            Đang tải thông tin đổi trả / hoàn tiền
          </Panel>
        ) : optionsQuery.isError || !formOptions ? (
          <RetryAlert
            message="Không thể tải thông tin đổi trả / hoàn tiền."
            onRetry={() => void optionsQuery.refetch()}
          />
        ) : !formOptions.can_request ? (
          <div className="space-y-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3 text-sm text-tenant-foreground/80">
            <p>
              {formOptions.message ??
                "Đơn hàng chưa đủ điều kiện gửi yêu cầu đổi trả / hoàn tiền."}
            </p>
            <button
              type="button"
              onClick={closeForm}
              className={`${secondaryActionClass} border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground hover:bg-tenant-background`}
            >
              Đóng
            </button>
          </div>
        ) : (
          <AfterSalesForm
            orderNumber={order.order_number}
            options={formOptions}
            submitting={createRequestMutation.isPending}
            serverError={submitError}
            onSubmit={handleSubmitAfterSales}
            onCancel={closeForm}
          />
        )
      ) : null}

      {listQuery.isLoading ? (
        <Panel>
          <Loader2
            aria-hidden="true"
            className="h-4 w-4 animate-spin text-tenant-foreground"
          />
          Đang tải yêu cầu đổi trả / hoàn tiền
        </Panel>
      ) : listQuery.isError ? (
        <RetryAlert
          message="Không thể tải yêu cầu đổi trả / hoàn tiền."
          onRetry={() => void listQuery.refetch()}
        />
      ) : (
        <AfterSalesTracker
          requests={requests}
          busyRequestId={busyId}
          onLoadDetail={(id) => loadDetail(id)}
          onCancelRequest={async (request) => {
            await runWithBusy(request.id, async () => {
              await cancelMutation.mutateAsync(request.id);
              toast.success("Đã hủy yêu cầu.");
            });
          }}
          onUpdateBankAccount={async (request, input) => {
            await runWithBusy(request.id, async () => {
              await bankMutation.mutateAsync({ id: request.id, input });
              toast.success("Đã cập nhật tài khoản nhận tiền.");
            });
          }}
          onUpdateShipment={async (request, input) => {
            await runWithBusy(request.id, async () => {
              await shipmentMutation.mutateAsync({ id: request.id, input });
              toast.success("Đã cập nhật thông tin vận chuyển.");
            });
          }}
          onRespondConversion={async (request, accept) => {
            await runWithBusy(request.id, async () => {
              await conversionMutation.mutateAsync({ id: request.id, accept });
              toast.success(
                accept
                  ? "Đã đồng ý chuyển sang trả hàng và hoàn tiền."
                  : "Đã từ chối đề nghị chuyển hình thức.",
              );
            });
          }}
        />
      )}
    </section>
  );
}
