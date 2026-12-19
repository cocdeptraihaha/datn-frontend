"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SubscriptionsList, {
  SubscriptionsFallback,
} from "@/features/superadmin/subscriptions/SubscriptionsList";
import type { FilterValue } from "@/features/superadmin/subscriptions/types";

function SubscriptionsSearchParams() {
  const searchParams = useSearchParams();
  const rawFilter = searchParams.get("filter")?.trim();
  const initialFilter: FilterValue =
    rawFilter === "active" || rawFilter === "expiring" || rawFilter === "expired"
      ? rawFilter
      : "all";
  return (
    <SubscriptionsList
      initialFilter={initialFilter}
      initialPlanId={searchParams.get("plan_id")?.trim() || ""}
      initialStatus={searchParams.get("status")?.trim() || ""}
    />
  );
}

export default function SuperadminSubscriptionsPage() {
  return (
    <Suspense fallback={<SubscriptionsFallback />}>
      <SubscriptionsSearchParams />
    </Suspense>
  );
}
