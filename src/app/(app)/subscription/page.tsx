"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  Loader2,
  Lock,
  Rocket,
  Store,
} from "lucide-react";
import ActiveSubscription from "./ActiveSubscription";
import ConfirmationDialog from "./ConfirmationDialog";
import PaidPlanCard from "./PaidPlanCard";
import TrialPlanCard from "./TrialPlanCard";
import { useSubscriptionConfirmation } from "@/features/subscription/useSubscriptionConfirmation";
import { useSubscriptionOverview } from "@/features/subscription/useSubscriptionOverview";
import { formatMoney } from "@/features/subscription/subscriptionTypes";

export default function SubscriptionPage() {
  const { state, plan, price, trialDays, hasAccess, trialAvailable, loading } =
    useSubscriptionOverview();
  const { choice, submitting, openChoice, closeChoice, confirmChoice } =
    useSubscriptionConfirmation();

  return (
    <div className="min-h-screen bg-ml-canvas text-ml-ink">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-8">
        <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Tenantify">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ml-ink">
            <Store className="h-4 w-4 text-ml-mint" strokeWidth={2} />
          </span>
          <span className="text-[17px] font-semibold tracking-tight">Tenantify</span>
        </Link>

        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-full border border-ml-hairline px-4 py-2 text-sm font-medium text-ml-slate transition-colors duration-150 hover:border-ml-ink hover:text-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại quản trị
        </Link>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pb-16 pt-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-32 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-ml-ink" />
            <p className="text-sm text-ml-slate">Đang tải thông tin gói cước…</p>
          </div>
        ) : hasAccess && state ? (
          <ActiveSubscription state={state} plan={plan} price={price} />
        ) : (
          <>
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-ml-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-ml-slate">
                <Rocket className="h-3.5 w-3.5" />
                Bước 2 · Gói cước
              </span>
              <h1 className="mt-5 text-[32px] font-semibold leading-[1.2] tracking-tight sm:text-[40px]">
                Chọn cách bắt đầu bán hàng
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-base leading-[1.6] text-ml-slate">
                Tài khoản cần có gói cước trước khi tạo cửa hàng đầu tiên. Dùng thử
                7 ngày miễn phí hoặc đăng ký ngay để bắt đầu.
              </p>
            </div>

            {state?.status === "expired" ? (
              <div className="mx-auto mt-8 flex max-w-2xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Gói dùng thử của bạn đã kết thúc. Đăng ký gói {formatMoney(price)}/tháng
                  để tiếp tục tạo và vận hành cửa hàng.
                </p>
              </div>
            ) : null}

            <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
              <TrialPlanCard
                trialDays={trialDays}
                price={price}
                trialAvailable={trialAvailable}
                onSelect={() => openChoice("trial")}
              />
              <PaidPlanCard plan={plan} price={price} onSelect={() => openChoice("paid")} />
            </div>

            <p className="mx-auto mt-8 flex max-w-4xl items-center justify-center gap-2 text-center text-[13px] leading-[1.5] text-ml-stone">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              Thanh toán được mô phỏng cho môi trường đồ án — không có giao dịch thật.
            </p>
          </>
        )}
      </main>

      {choice ? (
        <ConfirmationDialog
          choice={choice}
          planName={plan?.name ?? "Starter"}
          price={price}
          trialDays={trialDays}
          submitting={submitting}
          onCancel={closeChoice}
          onConfirm={confirmChoice}
        />
      ) : null}
    </div>
  );
}
