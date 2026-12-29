"use client";

import Link from "next/link";
import SupportEmailLink from "@/components/SupportEmailLink";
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

export default function SubscriptionPage() {
  const { state, plans, plan, price, trialDays, hasAccess, trialAvailable, loading } =
    useSubscriptionOverview();
  const { open, submitting, openTrial, closeDialog, confirmTrial } =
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
          <>
            <ActiveSubscription state={state} plan={plan} price={price} />
            {state.is_trial && plans.length > 1 ? (
              <section aria-label="Các gói trả phí khả dụng" className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
                {plans.map((availablePlan) => <PaidPlanCard key={availablePlan.id} plan={availablePlan} price={Number(availablePlan.price)} />)}
              </section>
            ) : null}
          </>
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
                Tài khoản cần bắt đầu dùng thử để tạo cửa hàng đầu tiên. Khi hết dùng
                thử, gói trả phí được mua hoặc gia hạn qua hoá đơn trong trang quản trị.
              </p>
            </div>

            {!trialAvailable ? (
              <div className="mx-auto mt-8 flex max-w-2xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>
                    Gói dùng thử của bạn đã kết thúc hoặc tài khoản chưa có gói hiệu
                    lực. Mỗi tài khoản chỉ được dùng thử một lần.
                  </p>
                  <p className="mt-1">
                    Nếu bạn đã có cửa hàng, hãy{" "}
                    <Link
                      href="/admin/subscription"
                      className="font-semibold underline decoration-amber-400 underline-offset-4 hover:decoration-amber-900"
                    >
                      mở trang gói cước cửa hàng
                    </Link>{" "}
                    để mua hoặc gia hạn qua hoá đơn. Nếu chưa tạo được cửa hàng, liên hệ hỗ trợ:{" "}
                    <SupportEmailLink className="font-semibold underline decoration-amber-400 underline-offset-4 hover:decoration-amber-900" />
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
              <TrialPlanCard
                trialDays={trialDays}
                price={price}
                trialAvailable={trialAvailable}
                onSelect={openTrial}
              />
              {plans.map((availablePlan) => (
                <PaidPlanCard key={availablePlan.id} plan={availablePlan} price={Number(availablePlan.price)} />
              ))}
            </div>

            <p className="mx-auto mt-8 flex max-w-4xl items-center justify-center gap-2 text-center text-[13px] leading-[1.5] text-ml-stone">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              Thanh toán gói trả phí được mô phỏng trong trang quản trị cho môi trường
              đồ án — không có giao dịch thật.
            </p>
          </>
        )}
      </main>

      {open ? (
        <ConfirmationDialog
          planName={plan?.name ?? "Starter"}
          price={price}
          trialDays={trialDays}
          submitting={submitting}
          onCancel={closeDialog}
          onConfirm={confirmTrial}
        />
      ) : null}
    </div>
  );
}
