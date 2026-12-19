"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  CreditCard,
  Loader2,
  Lock,
  Rocket,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import { useAccessToken } from "@/lib/useAccessToken";

type Plan = {
  id: number;
  name: string;
  slug: string;
  price: string | number;
  interval: string;
  features: string[] | null;
};

type SubscriptionState = {
  status: string;
  plan: Plan | null;
  is_trial: boolean;
  trial_ends_at: string | null;
  trial_days: number;
  ends_at: string | null;
  days_remaining: number | null;
  trial_available: boolean;
  can_create_store: boolean;
};

type Choice = "trial" | "paid";

const formatMoney = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);

const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
};

const nextMonthDate = () => {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);

  return date.toISOString();
};

const STATUS_LABEL: Record<string, string> = {
  trialing: "Đang dùng thử",
  active: "Đang hoạt động",
  expired: "Đã hết hạn",
  cancelled: "Đã huỷ",
  past_due: "Quá hạn thanh toán",
  suspended: "Tạm ngưng",
  none: "Chưa đăng ký",
};

export default function SubscriptionPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [submitting, setSubmitting] = useState<Choice | null>(null);
  const submittingRef = useRef(false);

  const accessToken = useAccessToken();
  const enabled = Boolean(accessToken);

  const plansQuery = useQuery({
    queryKey: queryKeys.subscriptionPlans,
    queryFn: async () => unwrapList<Plan>((await api.get("/subscription/plans")).data),
    enabled,
  });
  const stateQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<SubscriptionState>((await api.get("/subscription")).data),
    enabled,
  });

  const plans = plansQuery.data ?? [];
  const state = stateQuery.data ?? null;
  const loading = !enabled || plansQuery.isLoading || stateQuery.isLoading;

  useEffect(() => {
    if (accessToken) return;
    if (typeof window !== "undefined" && localStorage.getItem("access_token")) return;
    router.replace("/auth/login");
  }, [accessToken, router]);

  const queryError = plansQuery.error ?? stateQuery.error;
  useEffect(() => {
    if (!queryError) return;

    const status = (queryError as { response?: { status?: number } }).response?.status;
    if (status === 401) {
      localStorage.removeItem("access_token");
      router.replace("/auth/login");
      return;
    }

    toast.error("Không thể tải thông tin gói cước. Vui lòng thử lại.");
  }, [queryError, router]);

  useEffect(() => {
    if (!choice) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) setChoice(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [choice, submitting]);

  const plan = state?.plan ?? plans[0] ?? null;
  const price = plan ? Number(plan.price) : 1;
  const trialDays = state?.trial_days ?? 7;
  const hasAccess = Boolean(state?.can_create_store);
  const trialAvailable = state?.trial_available ?? true;

  const confirmChoice = async () => {
    if (!choice || submitting || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(choice);

    try {
      const response = await api.post(
        choice === "trial" ? "/subscription/trial" : "/subscription/subscribe",
      );
      const nextState = (response.data as { meta?: SubscriptionState } | undefined)?.meta;
      if (nextState && typeof nextState.can_create_store === "boolean") {
        queryClient.setQueryData(queryKeys.subscriptionState, nextState);
      } else {
        await queryClient.refetchQueries({ queryKey: queryKeys.subscriptionState });
      }
      toast.success(
        choice === "trial"
          ? "Đã bắt đầu dùng thử miễn phí 7 ngày!"
          : "Đăng ký gói cước thành công!",
      );
      router.replace("/auth/create-store");
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data?.message ||
        "Không thể xử lý yêu cầu. Vui lòng thử lại.";
      toast.error(message);
      submittingRef.current = false;
      setSubmitting(null);
    }
  };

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
                  Sau đó {formatMoney(price)}/tháng, tự động gia hạn.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-ml-charcoal">
                  {[
                    "Dùng đầy đủ tính năng của gói",
                    "Tạo cửa hàng và đưa sản phẩm lên ngay",
                    "Không cần thanh toán trước",
                    `Tự chuyển sang gói trả phí khi hết ${trialDays} ngày`,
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
                    onClick={() => setChoice("trial")}
                    disabled={!trialAvailable}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-ml-ink bg-transparent px-5 text-sm font-medium text-ml-ink transition-colors duration-150 hover:bg-ml-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-ml-hairline disabled:text-ml-muted disabled:hover:bg-transparent disabled:hover:text-ml-muted"
                  >
                    {trialAvailable ? "Bắt đầu dùng thử" : "Bạn đã dùng thử"}
                    {trialAvailable ? <ArrowRight className="h-4 w-4" /> : null}
                  </button>
                </div>
              </section>

              <section
                aria-labelledby="paid-plan-title"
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

                <h2 id="paid-plan-title" className="relative mt-5 text-lg font-semibold">
                  {plan?.name ?? "Starter"}
                </h2>
                <p className="relative mt-1 text-sm leading-[1.5] text-white/60">
                  Một gói duy nhất, mọi tính năng cần để vận hành cửa hàng.
                </p>

                <div className="relative mt-6 flex items-end gap-1.5">
                  <span className="text-[40px] font-semibold leading-none tracking-tight">
                    {formatMoney(price)}
                  </span>
                  <span className="pb-1 text-sm text-white/60">/ tháng</span>
                </div>
                <p className="relative mt-1 text-[13px] text-white/50">
                  Thanh toán hàng tháng, gia hạn tự động.
                </p>

                <ul className="relative mt-6 space-y-3 text-sm text-white/85">
                  {(plan?.features?.length
                    ? plan.features
                    : [
                        "Không giới hạn sản phẩm",
                        "Tên miền phụ riêng của cửa hàng",
                        "Quản lý đơn hàng và tồn kho",
                        "Hỗ trợ kỹ thuật qua email",
                      ]
                  )
                    .slice(0, 5)
                    .map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-ml-mint" strokeWidth={2.5} />
                        <span>{feature}</span>
                      </li>
                    ))}
                </ul>

                <div className="relative mt-auto pt-8">
                  <button
                    type="button"
                    onClick={() => setChoice("paid")}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-mint px-5 text-sm font-semibold text-ml-ink transition-colors duration-150 hover:bg-ml-mint-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ml-ink"
                  >
                    Đăng ký ngay
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </section>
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
          onCancel={() => setChoice(null)}
          onConfirm={confirmChoice}
        />
      ) : null}
    </div>
  );
}

function ActiveSubscription({
  state,
  plan,
  price,
}: {
  state: SubscriptionState;
  plan: Plan | null;
  price: number;
}) {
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
            ? `Bạn có thể tạo cửa hàng ngay. Gói tự chuyển sang ${formatMoney(price)}/tháng khi hết ${state.days_remaining ?? 0} ngày dùng thử.`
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
              {formatMoney(price)} / tháng · Gia hạn tự động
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

function ConfirmationDialog({
  choice,
  planName,
  price,
  trialDays,
  submitting,
  onCancel,
  onConfirm,
}: {
  choice: Choice;
  planName: string;
  price: number;
  trialDays: number;
  submitting: Choice | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const busy = submitting !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-ml-ink/40 backdrop-blur-[2px]"
        onClick={busy ? undefined : onCancel}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-subscription-title"
        className="relative w-full max-w-md rounded-2xl border border-ml-hairline bg-ml-canvas p-6 shadow-[0_24px_60px_rgba(15,15,14,0.24)]"
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Đóng"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ml-steel transition-colors hover:bg-ml-surface hover:text-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint disabled:cursor-not-allowed"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 id="confirm-subscription-title" className="pr-8 text-lg font-semibold">
          {choice === "trial" ? `Bắt đầu dùng thử ${trialDays} ngày` : "Xác nhận đăng ký"}
        </h2>
        <p className="mt-1 text-sm leading-[1.5] text-ml-slate">
          {choice === "trial"
            ? `Bạn sẽ dùng đầy đủ tính năng miễn phí. Sau ${trialDays} ngày, gói tự chuyển sang trả phí hàng tháng.`
            : "Gói được kích hoạt ngay sau khi xác nhận và gia hạn tự động mỗi tháng."}
        </p>

        <dl className="mt-5 space-y-3 rounded-xl bg-ml-surface px-4 py-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ml-slate">Gói</dt>
            <dd className="font-medium">{planName}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ml-slate">{choice === "trial" ? "Hôm nay" : "Thanh toán"}</dt>
            <dd className="font-medium">
              {choice === "trial" ? formatMoney(0) : `${formatMoney(price)} / tháng`}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ml-slate">
              {choice === "trial" ? `Sau ${trialDays} ngày` : "Kỳ tiếp theo"}
            </dt>
            <dd className="font-medium">
              {choice === "trial" ? `${formatMoney(price)} / tháng` : formatDate(nextMonthDate())}
            </dd>
          </div>
        </dl>

        {choice === "paid" ? (
          <p className="mt-4 flex items-start gap-2 text-[13px] leading-[1.5] text-ml-stone">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Đây là thanh toán mô phỏng cho môi trường đồ án; không có thẻ nào bị trừ tiền.
          </p>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-11 rounded-full border border-ml-hairline px-5 text-sm font-medium text-ml-ink transition-colors hover:bg-ml-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:text-ml-muted"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            autoFocus
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ml-ink px-5 text-sm font-medium text-white transition-colors hover:bg-ml-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-ml-hairline disabled:text-ml-muted"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {choice === "trial" ? "Bắt đầu dùng thử" : `Thanh toán ${formatMoney(price)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
