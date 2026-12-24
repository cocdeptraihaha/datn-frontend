"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BellRing, X } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

type RenewalReminder = {
  days_left: number;
  milestone_days: 7 | 3 | 1;
  ends_at: string;
};

type SubscriptionPayload = {
  renewal_reminders_enabled?: boolean;
  can_manage_renewal_reminders?: boolean;
  renewal_reminder?: RenewalReminder | null;
};

const DISMISS_PREFIX = "renewal_reminder_dismissed:";
const REFETCH_INTERVAL_MS = 5 * 60 * 1000;
const STALE_TIME_MS = 60 * 1000;

const dismissStorageKey = (tenantId: string, reminder: RenewalReminder) =>
  `${DISMISS_PREFIX}${tenantId}:${reminder.ends_at}:${reminder.milestone_days}`;

const readDismissed = (key: string): boolean => {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

const writeDismissed = (key: string) => {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, "1");
  } catch {
    // Storage can be unavailable or full; dismissal stays in component state.
  }
};
export default function RenewalReminderBanner() {
  const { tenantId, role, loading } = useAdminAccess();
  const isOwner =
    !loading && typeof role === "string" && role.toLowerCase() === "owner";
  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({});

  const subscriptionQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "current"],
    queryFn: async () =>
      unwrapData<SubscriptionPayload | null>(
        (
          await api.get("/admin/subscription", {
            headers: { "X-Tenant-Id": tenantId as string },
          })
        ).data,
      ) ?? null,
    enabled: isOwner && Boolean(tenantId),
    staleTime: STALE_TIME_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  if (!isOwner || !tenantId) return null;
  if (subscriptionQuery.isError) return null;

  const data = subscriptionQuery.data;
  const reminder = data?.renewal_reminder;
  if (
    !data ||
    data.renewal_reminders_enabled !== true ||
    !reminder ||
    typeof reminder.days_left !== "number" ||
    !reminder.ends_at
  ) {
    return null;
  }

  const storageKey = dismissStorageKey(tenantId, reminder);
  const dismissed = Boolean(dismissedKeys[storageKey]) || readDismissed(storageKey);
  if (dismissed) return null;

  const dismiss = () => {
    writeDismissed(storageKey);
    setDismissedKeys((previous) => ({ ...previous, [storageKey]: true }));
  };

  const daysLeft = Math.max(0, Math.floor(reminder.days_left));
  return (
    <div
      role="status"
      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 border-b border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-2 text-[var(--app-warning)] lg:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:items-center"
    >
      <BellRing aria-hidden="true" className="col-start-1 row-start-1 h-5 w-5" />
      <div className="col-start-2 row-start-1 min-w-0">
        <p className="font-semibold">Gói cước sắp hết hạn</p>
        <p className="min-w-0 text-sm">
          Còn {daysLeft} ngày (tính cả hôm nay) trước khi gói cước hết hạn.
        </p>
      </div>
      <Link
        href="/admin/subscription"
        className="col-start-2 row-start-2 inline-flex min-h-11 items-center underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-warning-border)] focus-visible:ring-offset-2 lg:col-start-3 lg:row-start-1"
      >
        Gia hạn ngay
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Đóng nhắc gia hạn"
        title="Đóng nhắc gia hạn"
        className="col-start-3 row-start-1 inline-flex h-11 w-11 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-warning-border)] focus-visible:ring-offset-2 lg:col-start-4 lg:row-start-1"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}