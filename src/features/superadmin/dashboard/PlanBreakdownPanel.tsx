"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyBlock, SA_FOCUS, SA_LINK, SA_MUTED, SA_PANEL } from "@/components/superadmin/ui";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dashboardNumberFmt, type PlanBreakdownItem } from "./types";

export default function PlanBreakdownPanel({ plans, canView = true }: { plans: PlanBreakdownItem[]; canView?: boolean }) {
  const maxPlan = Math.max(1, ...plans.map((plan) => plan.subscriptions_count ?? 0));
  return (
    <div className={cn(SA_PANEL, "p-4 sm:p-5")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Phân bố gói cước</h2>
        {canView ? <Link href="/superadmin/plans" className={cn(SA_LINK, SA_FOCUS)}>
          Quản lý
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link> : null}
      </div>
      {plans.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {plans.map((plan) => {
            const count = plan.subscriptions_count ?? 0;
            return (
              <li key={plan.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  {canView ? <Link
                    href={`/superadmin/subscriptions?plan_id=${plan.id}`}
                    className={cn("truncate text-sm font-medium text-[var(--sa-text)] hover:underline", SA_FOCUS)}
                  >
                    {plan.name}
                  </Link> : <span className="truncate text-sm font-medium">{plan.name}</span>}
                  <span className={cn("shrink-0 text-sm tabular-nums", SA_MUTED)}>
                    <span className="font-semibold text-[var(--sa-text)]">{dashboardNumberFmt.format(count)}</span> cửa hàng
                  </span>
                </div>
                <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                  <div
                    className="h-full rounded-full bg-[var(--sa-accent)]"
                    style={{ width: `${Math.round((count / maxPlan) * 100)}%` }}
                  />
                </div>
                <p className={cn("text-xs", SA_MUTED)}>{formatMoney(plan.price)} / tháng</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyBlock>Chưa có gói cước nào.</EmptyBlock>
      )}
    </div>
  );
}
