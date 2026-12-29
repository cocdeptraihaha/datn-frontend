"use client";

import Link from "next/link";
import { getPlanFeatureLabels } from "@/lib/plan-entitlement-display";
import { ArrowRight, BadgeCheck, Check, CreditCard } from "lucide-react";
import { formatMoney, type Plan } from "@/features/subscription/subscriptionTypes";

type PaidPlanCardProps = {
  plan: Plan | null;
  price: number;
};

export default function PaidPlanCard({ plan, price }: PaidPlanCardProps) {
  const labels = getPlanFeatureLabels(plan?.features).slice(0, 5);
  const titleId = `paid-plan-title-${plan?.id ?? "default"}`;
  const intervalLabel = plan?.interval === "year" ? "năm" : "tháng";
  return (
    <section
      aria-labelledby={titleId}
      className="relative flex flex-col overflow-hidden rounded-2xl bg-ml-ink p-7 text-white shadow-[0_18px_40px_rgba(15,15,14,0.18)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-ml-mint/20 blur-2xl"
      />

      <div className="relative flex items-start justify-between gap-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
          <CreditCard className="h-5 w-5 text-ml-mint" />
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ml-mint px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-ml-ink">
          <BadgeCheck className="h-3.5 w-3.5" />
          Khuyến nghị
        </span>
      </div>

      <h2 id={titleId} className="relative mt-5 text-lg font-semibold">
        {plan?.name ?? "Starter"}
      </h2>
      <p className="relative mt-1 text-sm leading-[1.5] text-white/60">
        Quyền lợi và hạn mức theo gói đã chọn.
      </p>

      <div className="relative mt-6 flex items-end gap-1.5">
        <span className="text-[40px] font-semibold leading-none tracking-tight">
          {formatMoney(price)}
        </span>
        <span className="pb-1 text-sm text-white/60">/ {intervalLabel}</span>
      </div>
      <p className="relative mt-1 text-[13px] text-white/50">
        Thanh toán theo {intervalLabel} qua hoá đơn trong trang quản trị.
      </p>

      {labels.length > 0 ? (
        <ul className="relative mt-6 space-y-3 text-sm text-white/85">
          {labels.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-ml-mint" strokeWidth={2.5} />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="relative mt-auto pt-8">
        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-[13px] leading-[1.5] text-white/70">
          Gói trả phí được mua hoặc gia hạn qua hoá đơn trong trang quản trị, sau khi
          bạn đã tạo cửa hàng bằng bản dùng thử.
        </div>
        <Link
          href="/admin/subscription"
          className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-mint px-5 text-sm font-semibold text-ml-ink transition-colors duration-150 hover:bg-ml-mint-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ml-ink"
        >
          Mở gói cước trong quản trị
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
