"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, CalendarClock, TriangleAlert } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

type SubscriptionState = {
  status: string;
  plan: { name?: string | null } | null;
  is_trial: boolean;
  trial_ends_at: string | null;
  ends_at: string | null;
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return null;

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
};

const ACTIVE_STATUSES = ["active", "trialing"];

const LAPSED_STATUS_LABELS: Record<string, string> = {
  expired: "Đã hết hạn",
  past_due: "Quá hạn thanh toán",
  cancelled: "Đã huỷ",
  suspended: "Tạm ngưng",
};

/**
 * Account-level subscription state shown next to the active store. Only
 * merchants with a paid plan or an active trial see the badge; expired plans
 * get a renewal prompt.
 */
export default function SubscriptionStatusBadge() {
  const [subscription, setSubscription] = useState<SubscriptionState | null>(null);

  useEffect(() => {
    let active = true;

    api
      .get("/subscription")
      .then((response) => {
        if (active) setSubscription(unwrapData<SubscriptionState>(response.data));
      })
      .catch(() => {
        // No subscription info: keep the header free of noise.
      });

    return () => {
      active = false;
    };
  }, []);

  if (!subscription) return null;

  const { status, plan, is_trial: isTrial, trial_ends_at: trialEndsAt, ends_at: endsAt } =
    subscription;
  const lapsedLabel = LAPSED_STATUS_LABELS[status];
  const isActive = ACTIVE_STATUSES.includes(status);

  if (!isActive && !lapsedLabel) return null;

  const expiry = formatDate(isTrial ? trialEndsAt : endsAt);
  const planName = plan?.name ? `Gói ${plan.name}` : "Gói cước";
  const detail = [planName, expiry ? `hết hạn ${expiry}` : null].filter(Boolean).join(" · ");

  if (!isActive) {
    return (
      <Link
        href="/subscription"
        aria-label={`${lapsedLabel}. Gia hạn ngay`}
        title={`${lapsedLabel} — nhấn để gia hạn gói cước`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--app-warning)] transition-colors hover:border-[var(--app-warning)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2"
      >
        <TriangleAlert className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap">{lapsedLabel}</span>
        <span className="hidden whitespace-nowrap font-medium text-[var(--app-warning)] lg:inline">
          · Gia hạn ngay
        </span>
      </Link>
    );
  }

  return (
    <Link
      href="/subscription"
      aria-label={`Đã đăng ký ${detail}. Xem chi tiết gói cước`}
      title={`Đã đăng ký ${detail}`}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--app-success)] transition-colors hover:border-[var(--app-success)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2"
    >
      <BadgeCheck className="h-4 w-4 shrink-0" />
      <span className="whitespace-nowrap">Đã đăng ký</span>
      {expiry ? (
        <span className="hidden items-center gap-1 whitespace-nowrap font-medium text-[var(--app-success)] lg:inline-flex">
          <span aria-hidden>·</span>
          <CalendarClock className="h-3.5 w-3.5" />
          Hết hạn {expiry}
        </span>
      ) : null}
    </Link>
  );
}
