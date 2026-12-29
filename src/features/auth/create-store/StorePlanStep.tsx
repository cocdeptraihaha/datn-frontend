"use client";

import { useState } from "react";
import { getPlanFeatureLabels } from "@/lib/plan-entitlement-display";
import {
  ArrowRight,
  Check,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthHeading } from "@/components/auth/auth-ui";
import {
  formatBillingMoney,
  type MerchantPlan,
} from "@/components/admin/MerchantBillingCards";
import { intervalLabel } from "@/features/admin/subscription/subscription-utils";
import useStorePlanStep from "./useStorePlanStep";
import { primaryButtonClass, secondaryButtonClass } from "./styles";

type StorePlanStepProps = {
  tenantId: string;
  onFinish: () => void;
  storeName?: string;
};

function PlanFeatureList({ plan }: { plan: MerchantPlan }) {
  const features = getPlanFeatureLabels(plan.features).slice(0, 5);
  if (features.length === 0) return null;

  return (
    <ul className="mt-1 space-y-1.5 text-[13px] leading-[1.45] text-ml-slate">
      {features.map((feature) => (
        <li key={feature} className="flex items-start gap-2">
          <Check
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ml-mint-deep"
            strokeWidth={2.5}
            aria-hidden
          />
          <span className="min-w-0 break-words">{feature}</span>
        </li>
      ))}
    </ul>
  );
}

function LoadingBlock({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2 rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-slate"
    >
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-ml-ink" aria-hidden />
      {message}
    </div>
  );
}

function ErrorBlock({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 sm:min-h-10"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        Thử lại
      </button>
    </div>
  );
}

export default function StorePlanStep({
  tenantId,
  onFinish,
  storeName,
}: StorePlanStepProps) {
  const planStep = useStorePlanStep(tenantId);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [couponState, setCouponState] = useState({ tenantId, code: "" });
  const couponCode = couponState.tenantId === tenantId ? couponState.code : "";
  const {
    plans,
    plansPending,
    plansError,
    subscription,
    subscriptionPending,
    subscriptionError,
    currentPlan,
    isPaidActive,
    currentStatus,
    payingPlanId,
    paymentError,
    startPayment,
    clearPaymentError,
    refetchAll,
  } = planStep;

  const isTrial = currentStatus === "trialing";
  const effectiveSelectedPlanId = selectedPlanId || (isTrial && plans[0] ? String(plans[0].id) : "");
  const selectedPlan =
    plans.find((plan) => String(plan.id) === effectiveSelectedPlanId) ?? null;
  const paying = payingPlanId !== null;
  const trimmedStoreName = storeName?.trim();
  const storeLabel = trimmedStoreName || "cửa hàng của bạn";
  const currentPlanName = currentPlan?.name?.trim() || subscription?.plan?.name?.trim();

  const handlePay = () => {
    if (!selectedPlan || paying) return;
    startPayment(selectedPlan.id, couponCode.trim());
  };

  return (
    <>
      <AuthHeading
        title="Chọn gói cước"
        subtitle={
          isPaidActive
            ? `${trimmedStoreName ? `${trimmedStoreName} ` : "Cửa hàng của bạn "}đã có gói trả phí đang hoạt động. Tiếp tục để vào trang quản trị.`
            : isTrial
              ? `Chọn cách bắt đầu cho ${storeLabel}: dùng thử miễn phí hoặc thanh toán gói trả phí qua SePay.`
              : `Chọn gói cho ${storeLabel}. Cửa hàng chỉ bắt đầu bán sau khi thanh toán.`
        }
      />

      <div className="mt-6 space-y-4">
        {subscriptionPending ? (
          <LoadingBlock message="Đang tải thông tin gói cước của cửa hàng…" />
        ) : subscriptionError ? (
          <ErrorBlock
            message="Không thể tải thông tin gói cước của cửa hàng."
            onRetry={() => void refetchAll()}
          />
        ) : isPaidActive ? (
          <>
            <section
              aria-label="Gói cước hiện tại"
              className="rounded-2xl border border-ml-hairline bg-ml-surface-soft p-4 sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ml-ink text-ml-mint">
                  <ShieldCheck className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ml-steel">
                    Gói đang hoạt động
                  </p>
                  <h2 className="mt-0.5 break-words text-base font-semibold text-ml-ink">
                    {currentPlanName || "Gói trả phí"}
                  </h2>
                  {currentPlan?.price !== null &&
                  currentPlan?.price !== undefined ? (
                    <p className="mt-1 text-sm text-ml-slate">
                      {formatBillingMoney(currentPlan.price)} /{" "}
                      {intervalLabel(currentPlan.interval)}
                    </p>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-[1.5] text-ml-slate">
                Gói trả phí của cửa hàng đã được kích hoạt. Bạn có thể đổi hoặc
                gia hạn gói bất cứ lúc nào trong trang Gói cước &amp; thanh toán.
              </p>
            </section>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onFinish}
                className={primaryButtonClass}
              >
                Tiếp tục với gói hiện tại
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </>
        ) : plansPending ? (
          <LoadingBlock message="Đang tải danh sách gói cước…" />
        ) : plansError ? (
          <ErrorBlock
            message="Không thể tải danh sách gói cước khả dụng."
            onRetry={() => void refetchAll()}
          />
        ) : (
          <>
            <div className="rounded-2xl border border-ml-hairline bg-ml-surface-soft p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ml-mint-soft text-ml-mint-deep">
                  <Sparkles className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ml-ink">
                    {isTrial ? "Bạn đang dùng thử miễn phí" : "Cửa hàng chưa có gói cước"}
                  </p>
                  <p className="mt-1 text-[13px] leading-[1.5] text-ml-slate">
                    {isTrial && subscription?.plan?.name?.trim()
                      ? `Gói dùng thử hiện tại: ${subscription.plan.name.trim()}. `
                      : ""}
                    {isTrial ? "Tiếp tục dùng thử hoặc chọn gói trả phí." : "Chọn gói và thanh toán để kích hoạt cửa hàng."}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="button" onClick={() => void refetchAll()} disabled={paying} className={secondaryButtonClass}>
                <RefreshCw className="h-4 w-4" aria-hidden /> Làm mới danh sách gói
              </button>
            </div>
            {plans.length > 0 ? (
              <div
                role="radiogroup"
                aria-label="Chọn gói cước"
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {plans.map((plan) => {
                  const active =
                    selectedPlan !== null &&
                    String(plan.id) === String(selectedPlan.id);
                  return (
                    <div key={plan.id} className="relative">
                      <input
                        id={`store-plan-${plan.id}`}
                        type="radio"
                        name="store-plan"
                        value={String(plan.id)}
                        checked={active}
                        disabled={paying}
                        onChange={() => {
                          setSelectedPlanId(String(plan.id));
                          clearPaymentError();
                        }}
                        className="peer sr-only"
                      />
                      <label
                        htmlFor={`store-plan-${plan.id}`}
                        className={`flex h-full cursor-pointer flex-col gap-3 rounded-2xl border p-4 transition-colors peer-checked:border-ml-ink peer-checked:bg-ml-surface peer-checked:ring-2 peer-checked:ring-ml-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ml-mint peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ml-canvas ${
                          active
                            ? "border-ml-ink bg-ml-surface"
                            : "border-ml-hairline bg-ml-canvas hover:border-ml-ink/40"
                        }`}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="block min-w-0 break-words text-base font-semibold text-ml-ink">
                            {plan.name}
                          </span>
                          {active ? (
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-ml-ink"
                              aria-hidden
                            />
                          ) : null}
                        </span>
                        <span className="flex items-end gap-1.5">
                          <span className="text-[28px] font-semibold leading-none tracking-tight text-ml-ink">
                            {formatBillingMoney(plan.price)}
                          </span>
                          <span className="pb-0.5 text-sm text-ml-steel">
                            / {intervalLabel(plan.interval)}
                          </span>
                        </span>
                        <PlanFeatureList plan={plan} />
                      </label>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p
                role="status"
                className="rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-slate"
              >
                Hiện chưa có gói trả phí khả dụng. {isTrial ? "Bạn vẫn có thể tiếp tục dùng thử." : ""}
              </p>
            )}

            {plans.length > 0 ? (
              <div>
                <label htmlFor="store-plan-coupon" className="block text-sm font-medium text-ml-ink">Mã giảm giá gói cước (không bắt buộc)</label>
                <input id="store-plan-coupon" type="text" maxLength={80} value={couponCode} disabled={paying}
                  onChange={(event) => { setCouponState({ tenantId, code: event.target.value }); clearPaymentError(); }}
                  placeholder="Nhập mã giảm giá" className="mt-1.5 w-full rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-ink" />
                <p className="mt-1 text-xs text-ml-slate">Mã và số tiền sau giảm sẽ được xác nhận trên hóa đơn.</p>
              </div>
            ) : null}

            {paymentError ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {paymentError}
              </div>
            ) : null}

            <div className="rounded-xl border border-ml-hairline bg-ml-surface-soft px-4 py-3 text-[13px] leading-[1.5] text-ml-slate">
              Thanh toán qua SePay mở hoá đơn dịch vụ sandbox để quét mã QR và
              dùng nút giả lập thanh toán. Gói chỉ được kích hoạt sau khi hệ
              thống xác nhận thanh toán.
            </div>

            <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-between">
              {isTrial ? <button
                type="button"
                onClick={onFinish}
                disabled={paying}
                className={secondaryButtonClass}
              >
                Tiếp tục dùng thử
              </button> : null}
              <button
                type="button"
                onClick={handlePay}
                disabled={!selectedPlan || paying}
                aria-busy={paying || undefined}
                className={primaryButtonClass}
              >
                {paying ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden />
                )}
                {paying ? "Đang mở hoá đơn..." : "Thanh toán qua SePay"}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
