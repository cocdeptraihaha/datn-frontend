"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck } from "lucide-react";
import {
  formatDate,
  formatMoney,
  STATUS_LABEL,
  type Plan,
  type SubscriptionState,
} from "@/features/subscription/subscriptionTypes";

type ActiveSubscriptionProps = {
  state: SubscriptionState;
  plan: Plan | null;
  price: number;
};

export default function ActiveSubscription({
  state,
  plan,
  price,
}: ActiveSubscriptionProps) {
  const badgeClass = state.is_trial
    ? "bg-ml-mint-soft text-ml-mint-deep border-ml-mint/30"
    : "bg-ml-surface text-ml-charcoal border-ml-hairline";

  const endDate = state.is_trial ? state.trial_ends_at : state.ends_at;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-ml-hairline bg-ml-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-ml-slate">
          <BadgeCheck className="h-3.5 w-3.5 text-ml-mint-deep" />
          Gói cước của bạn
        </span>
        <h1 className="mt-5 text-[32px] font-semibold leading-[1.2] tracking-tight">
          {state.is_trial ? "Bạn đang trong thời gian dùng thử" : "Gói cước đang hoạt động"}
        </h1>
        <p className="mt-3 text-base leading-[1.6] text-ml-slate">
          {state.is_trial
            ? `Bạn có thể tạo cửa hàng ngay. Khi hết ${state.days_remaining ?? 0} ngày dùng thử, gói dùng thử sẽ kết thúc; bạn có thể mua gói trả phí qua hoá đơn trong trang quản trị.`
            : "Mọi tính năng đã sẵn sàng. Tiếp tục tạo cửa hàng của bạn."}
        </p>
      </div>

      <div className="mt-10 rounded-2xl border border-ml-hairline bg-ml-canvas p-7 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ml-steel">
              Gói hiện tại
            </p>
            <p className="mt-1 text-xl font-semibold">{plan?.name ?? "Starter"}</p>
            <p className="mt-1 text-sm text-ml-slate">
              {formatMoney(price)} / tháng · Gia hạn qua hoá đơn quản trị
            </p>
          </div>

          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badgeClass}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {STATUS_LABEL[state.status] ?? state.status}
          </span>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-dashed border-ml-hairline pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-[13px] text-ml-steel">
              {state.is_trial ? "Dùng thử đến" : "Kỳ tiếp theo"}
            </dt>
            <dd className="mt-1 text-sm font-medium text-ml-ink">{formatDate(endDate)}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ml-steel">Thời gian còn lại</dt>
            <dd className="mt-1 text-sm font-medium text-ml-ink">
              {state.days_remaining ?? 0} ngày
            </dd>
          </div>
        </dl>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/auth/create-store"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ml-ink px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-ml-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2"
          >
            Tiếp tục tạo cửa hàng
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/admin"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ml-hairline px-5 text-sm font-medium text-ml-ink transition-colors duration-150 hover:border-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2"
          >
            Về trang quản trị
          </Link>
        </div>
      </div>

      <p className="mt-6 text-center text-[13px] leading-[1.5] text-ml-stone">
        Cần thay đổi gói? Liên hệ{" "}
        <a
          href="mailto:support@tenantify.vn"
          className="text-ml-ink underline decoration-ml-hairline underline-offset-4 hover:decoration-ml-ink"
        >
          support@tenantify.vn
        </a>
        .
      </p>
    </div>
  );
}
