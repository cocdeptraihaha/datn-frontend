"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, FileText, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  MERCHANT_INVOICE_STATUS,
  MERCHANT_SUBSCRIPTION_STATUS,
  MerchantReconciliationCard,
  PaymentInstructionsCard,
  formatBillingDate,
  formatBillingDateTime,
  formatBillingMoney,
  type MerchantInvoice,
  type MerchantPlan,
  type MerchantSubscriptionRecord,
  type PaymentInstructionsData,
  type PaymentReconciliationData,
} from "@/components/admin/MerchantBillingCards";
import api from "@/lib/api";
import { unwrapData, unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { useAccessToken } from "@/lib/useAccessToken";
import { cn } from "@/lib/utils";

type SubscriptionPayload = {
  subscription?: MerchantSubscriptionRecord | null;
  status?: string | null;
};

type ApiErrorInfo = {
  status?: number;
  code?: string;
  message: string;
  fieldErrors: Record<string, string[] | string>;
};

const readApiError = (error: unknown, fallback: string): ApiErrorInfo => {
  const response = (error as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        code?: string;
        errors?: Record<string, string[] | string>;
      };
    };
  })?.response;
  const data = response?.data;
  return {
    status: response?.status,
    code: data?.code,
    message: data?.message?.trim() || fallback,
    fieldErrors: data?.errors && typeof data.errors === "object" ? data.errors : {},
  };
};

const INVOICE_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "pending", label: "Chờ thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "failed", label: "Thất bại" },
] as const;

const PAGE_SIZE = 10;

const intervalLabel = (interval?: string | null): string => {
  if (interval === "year") return "năm";
  if (interval === "week") return "tuần";
  if (interval === "day") return "ngày";
  return "tháng";
};

const statusBadgeClass = (status?: string | null): string => {
  switch ((status || "").toLowerCase()) {
    case "paid":
    case "active":
      return "bg-[var(--app-accent)] text-[var(--app-accent-foreground)] ring-[var(--app-focus)]";
    case "pending":
    case "trialing":
      return "bg-[var(--app-info-bg)] text-[var(--app-info)] ring-[var(--app-info-border)]";
    case "failed":
    case "expired":
    case "past_due":
      return "bg-[var(--app-danger-bg)] text-[var(--app-danger)] ring-[var(--app-danger-border)]";
    default:
      return "bg-[var(--app-muted)] text-[var(--app-card-foreground)] ring-[var(--app-border)]";
  }
};

const buttonSecondary =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-xs font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

const buttonPrimary =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 text-sm font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

function SubscriptionBillingPanel({
  tenantId,
  tenantName,
  canCreateInvoice,
}: {
  tenantId: string;
  tenantName: string | null;
  canCreateInvoice: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);

  const tenantHeaders = { "X-Tenant-Id": tenantId };

  const plansQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "plans"],
    queryFn: async () =>
      unwrapList<MerchantPlan>((await api.get("/subscription/plans", { headers: tenantHeaders })).data),
    staleTime: 5 * 60 * 1000,
  });

  const subscriptionQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "current"],
    queryFn: async () =>
      unwrapData<SubscriptionPayload | null>(
        (await api.get("/admin/subscription", { headers: tenantHeaders })).data,
      ) ?? null,
  });

  const invoicesQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "invoices", { statusFilter, page }],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        tenant_id: tenantId,
        page,
        per_page: PAGE_SIZE,
      };
      if (statusFilter) params.status = statusFilter;
      return (
        await api.get("/subscription/invoices", { params, headers: tenantHeaders })
      ).data;
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "invoice", selectedInvoiceId],
    queryFn: async () =>
      unwrapData<MerchantInvoice | null>(
        (
          await api.get(`/subscription/invoices/${selectedInvoiceId}`, {
            headers: tenantHeaders,
          })
        ).data,
      ) ?? null,
    enabled: selectedInvoiceId !== null,
  });

  const plans = plansQuery.data ?? [];
  const invoices = unwrapList<MerchantInvoice>(invoicesQuery.data);
  const meta = unwrapMeta(invoicesQuery.data);
  const pageInfo = {
    page: typeof meta.current_page === "number" ? meta.current_page : page,
    lastPage: typeof meta.last_page === "number" ? meta.last_page : 1,
    total: typeof meta.total === "number" ? meta.total : invoices.length,
  };

  const refreshAll = async () => {
    await Promise.all([
      subscriptionQuery.refetch(),
      invoicesQuery.refetch(),
      selectedInvoiceId !== null ? detailQuery.refetch() : Promise.resolve(),
    ]);
  };

  const submitInvoice = async () => {
    if (creating) return;
    if (!selectedPlanId) {
      setCreateError("Vui lòng chọn gói cước để tạo hóa đơn.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const response = await api.post(
        "/subscription/invoices",
        { tenant_id: tenantId, plan_id: Number(selectedPlanId) },
        { headers: tenantHeaders },
      );
      const created = unwrapData<MerchantInvoice | null>(response.data);
      toast.success("Đã tạo hóa đơn chờ thanh toán (sandbox).");
      setSelectedPlanId("");
      setStatusFilter("");
      setPage(1);
      await invoicesQuery.refetch();
      if (created?.id) setSelectedInvoiceId(created.id);
    } catch (error: unknown) {
      const info = readApiError(error, "Không thể tạo hóa đơn.");
      const fieldError = info.fieldErrors.plan_id;
      const firstError = Array.isArray(fieldError) ? fieldError[0] : fieldError;
      if (firstError) {
        setCreateError(firstError);
      } else {
        setCreateError(info.message);
      }
      toast.error(info.message);
    } finally {
      setCreating(false);
    }
  };

  const currentStatus =
    subscriptionQuery.data?.status ||
    subscriptionQuery.data?.subscription?.status ||
    "none";
  const currentSubscription = subscriptionQuery.data?.subscription ?? null;
  const currentPlan = currentSubscription?.plan ?? null;
  const detail = detailQuery.data ?? null;
  const paymentInstructions: PaymentInstructionsData | null =
    detail?.payment_instructions ?? null;
  const reconciliation: PaymentReconciliationData | null =
    detail?.reconciliation ?? null;

  return (
    <div className="space-y-6">
      <div className="admin-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-2 text-sm text-[var(--app-card-foreground)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--app-accent-foreground)]" aria-hidden="true" />
          <span>
            Cửa hàng đang chọn:{" "}
            <strong className="font-semibold text-[var(--app-card-foreground)]">
              {tenantName?.trim() || tenantId}
            </strong>{" "}
            <span className="font-mono text-xs text-[var(--app-muted-foreground)]">({tenantId})</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={
            subscriptionQuery.isFetching ||
            invoicesQuery.isFetching ||
            detailQuery.isFetching
          }
          className={buttonSecondary}
        >
          <RefreshCw
            className={cn(
              "h-3.5 w-3.5",
              (subscriptionQuery.isFetching ||
                invoicesQuery.isFetching ||
                detailQuery.isFetching) &&
                "animate-spin",
            )}
            aria-hidden="true"
          />
          Làm mới dữ liệu cửa hàng
        </button>
      </div>

      <section aria-labelledby="shop-plan-heading" className="admin-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="shop-plan-heading" className="text-base font-semibold text-[var(--app-card-foreground)]">
              Gói cước hiện tại của cửa hàng
            </h2>
            <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
              Gói hiệu lực theo đúng cửa hàng đang chọn, không dùng chung với cửa hàng khác.
            </p>
          </div>
          {!subscriptionQuery.isPending && !subscriptionQuery.isError ? (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                statusBadgeClass(currentStatus),
              )}
            >
              {MERCHANT_SUBSCRIPTION_STATUS[currentStatus] ?? currentStatus}
            </span>
          ) : null}
        </div>

        {subscriptionQuery.isPending ? (
          <p role="status" className="mt-4 text-sm text-[var(--app-muted-foreground)]">
            Đang tải gói cước của cửa hàng…
          </p>
        ) : subscriptionQuery.isError ? (
          <div className="mt-4 space-y-3">
            <p role="alert" className="text-sm text-[var(--app-danger)]">
              Không thể tải gói cước của cửa hàng.
            </p>
            <button
              type="button"
              onClick={() => void subscriptionQuery.refetch()}
              className={buttonSecondary}
            >
              Thử lại
            </button>
          </div>
        ) : !currentSubscription || currentStatus === "none" ? (
          <p className="mt-4 text-sm text-[var(--app-muted-foreground)]">
            Cửa hàng này chưa có gói cước hiệu lực. Bạn có thể tạo hóa đơn theo gói bên dưới để nền tảng ghi nhận thanh toán sandbox.
          </p>
        ) : (
          <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Gói</dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--app-card-foreground)]">
                {currentPlan?.name?.trim() || "Chưa có tên gói"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Phí định kỳ</dt>
              <dd className="mt-1 text-sm text-[var(--app-card-foreground)]">
                {currentPlan
                  ? `${formatBillingMoney(currentPlan.price)} / ${intervalLabel(currentPlan.interval)}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                {currentStatus === "trialing" ? "Kết thúc dùng thử" : "Ngày đến hạn"}
              </dt>
              <dd className="mt-1 text-sm text-[var(--app-card-foreground)]">
                {formatBillingDateTime(
                  currentStatus === "trialing"
                    ? (currentSubscription.trial_ends_at ?? currentSubscription.ends_at)
                    : currentSubscription.ends_at,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Bắt đầu</dt>
              <dd className="mt-1 text-sm text-[var(--app-card-foreground)]">
                {formatBillingDateTime(currentSubscription.starts_at)}
              </dd>
            </div>
          </dl>
        )}
      </section>

      <section aria-labelledby="create-invoice-heading" className="admin-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="create-invoice-heading" className="text-base font-semibold text-[var(--app-card-foreground)]">
              Tạo hóa đơn sandbox theo gói
            </h2>
            <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
              Chọn gói cước; số tiền do backend tính theo giá gói. Không nhập số tiền thủ công và không gọi cổng thanh toán thật.
            </p>
          </div>
        </div>

        {!canCreateInvoice ? (
          <p
            role="status"
            className="mt-4 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
          >
            Cửa hàng đang tạm dừng hoặc phiên hiện tại không có quyền ghi, nên chưa thể tạo hóa đơn mới.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="merchant-invoice-plan" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Gói cước
              </label>
              {plansQuery.isError ? (
                <p role="alert" className="mt-1.5 text-xs text-[var(--app-danger)]">
                  Không tải được danh sách gói.{" "}
                  <button
                    type="button"
                    onClick={() => void plansQuery.refetch()}
                    className="font-semibold underline"
                  >
                    Thử lại
                  </button>
                </p>
              ) : (
                <select
                  id="merchant-invoice-plan"
                  value={selectedPlanId}
                  onChange={(event) => {
                    setSelectedPlanId(event.target.value);
                    setCreateError(null);
                  }}
                  disabled={plansQuery.isPending || plans.length === 0}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-sm text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  <option value="">
                    {plansQuery.isPending
                      ? "Đang tải gói…"
                      : plans.length === 0
                        ? "-- Chưa có gói khả dụng --"
                        : "-- Chọn gói cước --"}
                  </option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={String(plan.id)}>
                      {plan.name} — {formatBillingMoney(plan.price)} / {intervalLabel(plan.interval)}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="button"
              onClick={() => void submitInvoice()}
              disabled={
                creating ||
                plansQuery.isPending ||
                plans.length === 0 ||
                !selectedPlanId
              }
              className={buttonPrimary}
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )}
              {creating ? "Đang tạo hóa đơn…" : "Tạo hóa đơn theo gói"}
            </button>
          </div>
        )}
        {createError ? (
          <p role="alert" className="mt-3 text-sm text-[var(--app-danger)]">
            {createError}
          </p>
        ) : null}
      </section>

      {selectedInvoiceId !== null ? (
        <section
          aria-labelledby="merchant-invoice-detail-heading"
          className="admin-card space-y-4 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="merchant-invoice-detail-heading"
                className="text-base font-semibold text-[var(--app-card-foreground)]"
              >
                Chi tiết hóa đơn &amp; đối soát
              </h2>
              <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
                Hóa đơn của cửa hàng {tenantName?.trim() || tenantId}. Làm mới để cập nhật trạng thái thanh toán sandbox.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void detailQuery.refetch()}
                disabled={detailQuery.isFetching}
                className={buttonSecondary}
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", detailQuery.isFetching && "animate-spin")}
                  aria-hidden="true"
                />
                Làm mới hóa đơn
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoiceId(null)}
                className={buttonSecondary}
              >
                Đóng
              </button>
            </div>
          </div>

          {detailQuery.isPending ? (
            <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
              Đang tải chi tiết hóa đơn…
            </p>
          ) : detailQuery.isError ? (
            <p role="alert" className="text-sm text-[var(--app-danger)]">
              {readApiError(detailQuery.error, "Không thể tải chi tiết hóa đơn.").message}
            </p>
          ) : !detail ? (
            <p className="text-sm text-[var(--app-muted-foreground)]">Không tìm thấy hóa đơn.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-all font-mono text-sm font-semibold text-[var(--app-card-foreground)]">
                  {detail.invoice_number || `#${detail.id}`}
                </h3>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                    statusBadgeClass(detail.status),
                  )}
                >
                  {MERCHANT_INVOICE_STATUS[detail.status || ""] ?? detail.status ?? "—"}
                </span>
                <span className="inline-flex items-center rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]">
                  {(detail.environment || "sandbox") === "sandbox"
                    ? "Mô phỏng (sandbox)"
                    : detail.environment}
                </span>
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Gói</dt>
                  <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                    {detail.plan?.name?.trim() || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Số tiền</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--app-card-foreground)]">
                    {formatBillingMoney(detail.amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Hạn thanh toán</dt>
                  <dd className="mt-0.5 text-[var(--app-card-foreground)]">{formatBillingDateTime(detail.expires_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Đã thanh toán lúc</dt>
                  <dd className="mt-0.5 text-[var(--app-card-foreground)]">{formatBillingDateTime(detail.paid_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Kỳ thanh toán</dt>
                  <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                    {formatBillingDate(detail.billing_start)} – {formatBillingDate(detail.billing_end)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Giảm giá</dt>
                  <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                    {formatBillingMoney(detail.discount_amount)}
                    {detail.coupon_code ? ` (${detail.coupon_code})` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Đã hoàn</dt>
                  <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                    {formatBillingMoney(detail.refunded_amount)}
                  </dd>
                </div>
              </dl>

              {detail.status === "pending" ? (
                detail.payment_instructions_available === true && paymentInstructions ? (
                  <PaymentInstructionsCard instructions={paymentInstructions} />
                ) : detail.payment_instructions_available === false ? (
                  <p
                    role="status"
                    className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
                  >
                    Backend chưa cấu hình tài khoản ngân hàng sandbox cho VietQR nên chưa có hướng dẫn thanh toán. Hệ thống không hiển thị mã giả.
                  </p>
                ) : (
                  <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
                    Chưa có hướng dẫn thanh toán cho hóa đơn này. Bấm “Làm mới hóa đơn” để kiểm tra lại.
                  </p>
                )
              ) : null}

              {reconciliation ? (
                <MerchantReconciliationCard
                  reconciliation={reconciliation}
                  onRefresh={() => void detailQuery.refetch()}
                  refreshing={detailQuery.isFetching}
                />
              ) : (
                <p className="rounded-xl border border-dashed border-[var(--app-border)] px-4 py-3 text-sm text-[var(--app-muted-foreground)]">
                  Chưa có dữ liệu đối soát cho hóa đơn này.
                </p>
              )}
            </>
          )}
        </section>
      ) : null}

      <section aria-labelledby="merchant-invoices-heading" className="admin-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="merchant-invoices-heading" className="text-base font-semibold text-[var(--app-card-foreground)]">
              Hóa đơn gói cước của cửa hàng
            </h2>
            <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
              Chỉ hiển thị hóa đơn thuộc cửa hàng đang chọn. Mọi hóa đơn đều là sandbox.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="merchant-invoice-status" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Trạng thái
              </label>
              <select
                id="merchant-invoice-status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="mt-1.5 min-h-[40px] rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-sm text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {INVOICE_STATUS_OPTIONS.map((option) => (
                  <option key={option.value || "all"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void invoicesQuery.refetch()}
              disabled={invoicesQuery.isFetching}
              className={buttonSecondary}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", invoicesQuery.isFetching && "animate-spin")}
                aria-hidden="true"
              />
              Làm mới danh sách
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--app-border)] text-xs uppercase tracking-wide text-[var(--app-muted-foreground)]">
                <th scope="col" className="px-3 py-2 font-semibold">Hóa đơn</th>
                <th scope="col" className="px-3 py-2 font-semibold">Gói</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Số tiền</th>
                <th scope="col" className="px-3 py-2 font-semibold">Trạng thái</th>
                <th scope="col" className="px-3 py-2 font-semibold">Hạn / thanh toán</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {invoicesQuery.isPending ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-[var(--app-muted-foreground)]" role="status">
                    Đang tải hóa đơn của cửa hàng…
                  </td>
                </tr>
              ) : invoicesQuery.isError ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-[var(--app-danger)]">
                    {readApiError(invoicesQuery.error, "Không thể tải hóa đơn.").message}
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-[var(--app-muted-foreground)]">
                    Cửa hàng chưa có hóa đơn nào phù hợp.
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice.id} className="border-b border-[var(--app-border)] last:border-0">
                    <td className="px-3 py-3 align-top">
                      <p className="break-all font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
                        {invoice.invoice_number || `#${invoice.id}`}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                        {invoice.tenant?.name || tenantName || tenantId}
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top text-sm text-[var(--app-card-foreground)]">
                      {invoice.plan?.name?.trim() || "—"}
                    </td>
                    <td className="px-3 py-3 text-right align-top font-semibold tabular-nums text-[var(--app-card-foreground)]">
                      {formatBillingMoney(invoice.amount)}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                          statusBadgeClass(invoice.status),
                        )}
                      >
                        {MERCHANT_INVOICE_STATUS[invoice.status || ""] ?? invoice.status ?? "—"}
                      </span>
                    </td>
                    <td className="px-3 py-3 align-top text-xs text-[var(--app-muted-foreground)]">
                      <p>Hạn: {formatBillingDateTime(invoice.expires_at)}</p>
                      {invoice.paid_at ? <p>Trả: {formatBillingDateTime(invoice.paid_at)}</p> : null}
                      <p>Kỳ: {formatBillingDate(invoice.billing_start)} – {formatBillingDate(invoice.billing_end)}</p>
                    </td>
                    <td className="px-3 py-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceId(invoice.id)}
                        className={buttonSecondary}
                      >
                        {invoice.status === "pending" ? "Thanh toán / chi tiết" : "Xem chi tiết"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!invoicesQuery.isPending && !invoicesQuery.isError ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--app-muted-foreground)]">
            <span>
              {pageInfo.total.toLocaleString("vi-VN")} hóa đơn · Trang {pageInfo.page}/{pageInfo.lastPage}
            </span>
            {pageInfo.lastPage > 1 ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                  className={buttonSecondary}
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.min(pageInfo.lastPage, value + 1))}
                  disabled={page >= pageInfo.lastPage}
                  className={buttonSecondary}
                >
                  Trang sau
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default function SubscriptionPage() {
  const access = useAdminAccess();
  const { loading, role, tenantId, tenantName, tenantStatus, canWrite } = access;
  const token = useAccessToken();
  const isOwner = typeof role === "string" && role.toLowerCase() === "owner";

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">Gói cước &amp; thanh toán cửa hàng</h1>
        <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
          Theo dõi gói hiệu lực của cửa hàng, hóa đơn sandbox và đối soát thanh toán. Dữ liệu được tách theo từng cửa hàng.
        </p>
      </header>

      {loading ? (
        <div className="admin-card p-6" role="status" aria-live="polite">
          <p className="text-sm text-[var(--app-muted-foreground)]">Đang kiểm tra quyền truy cập…</p>
        </div>
      ) : !isOwner ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-card-foreground)]">Chỉ chủ cửa hàng có thể xem gói cước và thanh toán của cửa hàng.</p>
        </div>
      ) : !token ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-danger)]">
            Không thể xác thực phiên đăng nhập. Vui lòng đăng nhập lại.
          </p>
        </div>
      ) : !tenantId ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-card-foreground)]">
            Chưa xác định được cửa hàng đang chọn. Hãy chọn cửa hàng trước khi xem gói cước.
          </p>
        </div>
      ) : (
        <SubscriptionBillingPanel
          key={tenantId}
          tenantId={tenantId}
          tenantName={tenantName}
          canCreateInvoice={canWrite && tenantStatus !== "suspended"}
        />
      )}
    </section>
  );
}
