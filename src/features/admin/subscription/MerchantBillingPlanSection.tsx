"use client";

import { RefreshCw, ShieldCheck } from "lucide-react";
import {
  MERCHANT_SUBSCRIPTION_STATUS,
  formatBillingDateTime,
  formatBillingMoney,
  type MerchantPlan,
  type MerchantSubscriptionRecord,
} from "@/components/admin/MerchantBillingCards";
import { cn } from "@/lib/utils";
import {
  buttonSecondary,
  intervalLabel,
  statusBadgeClass,
} from "./subscription-utils";

export default function MerchantBillingPlanSection({
  tenantId,
  tenantName,
  isRefreshing,
  onRefreshAll,
  subscriptionPending,
  subscriptionError,
  onRetrySubscription,
  currentStatus,
  currentSubscription,
  currentPlan,
}: {
  tenantId: string;
  tenantName: string | null;
  isRefreshing: boolean;
  onRefreshAll: () => void;
  subscriptionPending: boolean;
  subscriptionError: boolean;
  onRetrySubscription: () => void;
  currentStatus: string;
  currentSubscription: MerchantSubscriptionRecord | null;
  currentPlan: MerchantPlan | null;
}) {
  return (
    <>
      <div className="admin-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-2 text-sm text-[var(--app-card-foreground)]">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[var(--app-accent-foreground)]"
            aria-hidden="true"
          />
          <span>
            Cửa hàng đang chọn:{" "}
            <strong className="font-semibold text-[var(--app-card-foreground)]">
              {tenantName?.trim() || tenantId}
            </strong>{" "}
            <span className="font-mono text-xs text-[var(--app-muted-foreground)]">
              ({tenantId})
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          disabled={isRefreshing}
          className={buttonSecondary}
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
          Làm mới dữ liệu cửa hàng
        </button>
      </div>

      <section aria-labelledby="shop-plan-heading" className="admin-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="shop-plan-heading"
              className="text-base font-semibold text-[var(--app-card-foreground)]"
            >
              Gói cước hiện tại của cửa hàng
            </h2>
            <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
              Gói hiệu lực theo đúng cửa hàng đang chọn, không dùng chung với
              cửa hàng khác.
            </p>
          </div>
          {!subscriptionPending && !subscriptionError ? (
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

        {subscriptionPending ? (
          <p
            role="status"
            className="mt-4 text-sm text-[var(--app-muted-foreground)]"
          >
            Đang tải gói cước của cửa hàng…
          </p>
        ) : subscriptionError ? (
          <div className="mt-4 space-y-3">
            <p role="alert" className="text-sm text-[var(--app-danger)]">
              Không thể tải gói cước của cửa hàng.
            </p>
            <button
              type="button"
              onClick={onRetrySubscription}
              className={buttonSecondary}
            >
              Thử lại
            </button>
          </div>
        ) : !currentSubscription || currentStatus === "none" ? (
          <p className="mt-4 text-sm text-[var(--app-muted-foreground)]">
            Cửa hàng này chưa có gói cước hiệu lực. Bạn có thể tạo hóa đơn theo
            gói bên dưới để nền tảng ghi nhận thanh toán sandbox.
          </p>
        ) : (
          <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Gói
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--app-card-foreground)]">
                {currentPlan?.name?.trim() || "Chưa có tên gói"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Phí định kỳ
              </dt>
              <dd className="mt-1 text-sm text-[var(--app-card-foreground)]">
                {currentPlan
                  ? `${formatBillingMoney(currentPlan.price)} / ${intervalLabel(currentPlan.interval)}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                {currentStatus === "trialing"
                  ? "Kết thúc dùng thử"
                  : "Ngày đến hạn"}
              </dt>
              <dd className="mt-1 text-sm text-[var(--app-card-foreground)]">
                {formatBillingDateTime(
                  currentStatus === "trialing"
                    ? (currentSubscription.trial_ends_at ??
                        currentSubscription.ends_at)
                    : currentSubscription.ends_at,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Bắt đầu
              </dt>
              <dd className="mt-1 text-sm text-[var(--app-card-foreground)]">
                {formatBillingDateTime(currentSubscription.starts_at)}
              </dd>
            </div>
          </dl>
        )}
      </section>
    </>
  );
}
