"use client";

import { ArrowRight, Check, Sparkles } from "lucide-react";
import { formatMoney } from "@/features/subscription/subscriptionTypes";

type TrialPlanCardProps = {
  trialDays: number;
  price: number;
  trialAvailable: boolean;
  onSelect: () => void;
};

export default function TrialPlanCard({
  trialDays,
  price,
  trialAvailable,
  onSelect,
}: TrialPlanCardProps) {
  return (
    <section
      aria-labelledby="trial-plan-title"
      className="flex flex-col rounded-2xl border border-ml-hairline bg-ml-canvas p-7 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
    >
      <div className="flex items-start justify-between gap-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ml-mint-soft">
          <Sparkles className="h-5 w-5 text-ml-mint-deep" />
        </span>
        <span className="rounded-full border border-ml-hairline px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-ml-steel">
          Miễn phí
        </span>
      </div>

      <h2 id="trial-plan-title" className="mt-5 text-lg font-semibold">
        Dùng thử {trialDays} ngày
      </h2>
      <p className="mt-1 text-sm leading-[1.5] text-ml-slate">
        Trải nghiệm đầy đủ tính năng trước khi quyết định.
      </p>

      <div className="mt-6 flex items-end gap-1.5">
        <span className="text-[40px] font-semibold leading-none tracking-tight">
          {formatMoney(0)}
        </span>
        <span className="pb-1 text-sm text-ml-steel">/ {trialDays} ngày đầu</span>
      </div>
      <p className="mt-1 text-[13px] text-ml-stone">
        Khi hết {trialDays} ngày dùng thử, mua gói {formatMoney(price)}/tháng qua hoá
        đơn trong trang quản trị để tiếp tục.
      </p>

      <ul className="mt-6 space-y-3 text-sm text-ml-charcoal">
        {[
          "Dùng đầy đủ tính năng của gói",
          "Tạo cửa hàng và đưa sản phẩm lên ngay",
          "Không cần thanh toán trước",
          `Không tự chuyển sang gói trả phí khi hết ${trialDays} ngày`,
        ].map((feature) => (
          <li key={feature} className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-ml-mint-deep" strokeWidth={2.5} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={onSelect}
          disabled={!trialAvailable}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-ml-ink bg-transparent px-5 text-sm font-medium text-ml-ink transition-colors duration-150 hover:bg-ml-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-ml-hairline disabled:text-ml-muted disabled:hover:bg-transparent disabled:hover:text-ml-muted"
        >
          {trialAvailable ? "Bắt đầu dùng thử" : "Bạn đã dùng thử"}
          {trialAvailable ? <ArrowRight className="h-4 w-4" /> : null}
        </button>
      </div>
    </section>
  );
}
