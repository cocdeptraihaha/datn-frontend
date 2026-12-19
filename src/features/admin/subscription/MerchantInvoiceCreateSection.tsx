"use client";

import { CreditCard, FileText, Loader2 } from "lucide-react";
import {
  formatBillingMoney,
  type MerchantPlan,
} from "@/components/admin/MerchantBillingCards";
import {
  buttonPrimary,
  intervalLabel,
} from "./subscription-utils";

export default function MerchantInvoiceCreateSection({
  canCreateInvoice,
  plansPending,
  plansError,
  onRetryPlans,
  plans,
  selectedPlanId,
  onPlanChange,
  createError,
  creating,
  onSubmit,
}: {
  canCreateInvoice: boolean;
  plansPending: boolean;
  plansError: boolean;
  onRetryPlans: () => void;
  plans: MerchantPlan[];
  selectedPlanId: string;
  onPlanChange: (planId: string) => void;
  createError: string | null;
  creating: boolean;
  onSubmit: () => void;
}) {
  return (
    <section
      aria-labelledby="create-invoice-heading"
      className="admin-card p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
          <CreditCard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="create-invoice-heading"
            className="text-base font-semibold text-[var(--app-card-foreground)]"
          >
            Tạo hóa đơn sandbox theo gói
          </h2>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Chọn gói cước; số tiền do backend tính theo giá gói. Không nhập số
            tiền thủ công và không gọi cổng thanh toán thật.
          </p>
        </div>
      </div>

      {!canCreateInvoice ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
        >
          Cửa hàng đang tạm dừng hoặc phiên hiện tại không có quyền ghi, nên
          chưa thể tạo hóa đơn mới.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="merchant-invoice-plan"
              className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
            >
              Gói cước
            </label>
            {plansError ? (
              <p
                role="alert"
                className="mt-1.5 text-xs text-[var(--app-danger)]"
              >
                Không tải được danh sách gói.{" "}
                <button
                  type="button"
                  onClick={onRetryPlans}
                  className="font-semibold underline"
                >
                  Thử lại
                </button>
              </p>
            ) : (
              <select
                id="merchant-invoice-plan"
                value={selectedPlanId}
                onChange={(event) => onPlanChange(event.target.value)}
                disabled={plansPending || plans.length === 0}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-sm text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <option value="">
                  {plansPending
                    ? "Đang tải gói…"
                    : plans.length === 0
                      ? "-- Chưa có gói khả dụng --"
                      : "-- Chọn gói cước --"}
                </option>
                {plans.map((plan) => (
                  <option key={plan.id} value={String(plan.id)}>
                    {plan.name} — {formatBillingMoney(plan.price)} /{" "}
                    {intervalLabel(plan.interval)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <button
            type="button"
            onClick={onSubmit}
            disabled={
              creating ||
              plansPending ||
              plans.length === 0 ||
              !selectedPlanId
            }
            className={buttonPrimary}
          >
            {creating ? (
              <Loader2
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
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
  );
}
