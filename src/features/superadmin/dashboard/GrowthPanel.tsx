"use client";

import { Notice, Panel } from "@/components/superadmin/ui";
import { formatVnDate } from "@/lib/date-utils";
import { dashboardNumberFmt, type GrowthPoint } from "./types";

export default function GrowthPanel({
  growth,
  granularity,
}: {
  growth: GrowthPoint[] | null | undefined;
  granularity?: "day" | "month" | "year" | "decade";
}) {
  if (!growth || growth.length === 0) {
    return (
      <Panel title="Tăng trưởng cửa hàng" description="Số phát sinh trong kỳ theo nguồn API">
        <Notice tone="muted">
          {growth?.length === 0 ? "Không có cửa hàng mới trong kỳ." : "Chưa có dữ liệu tăng trưởng."}
        </Notice>
      </Panel>
    );
  }

  const max = Math.max(1, ...growth.map((point) => Number(point.new_tenants ?? point.tenants ?? 0)));

  return (
    <Panel title="Tăng trưởng cửa hàng" description={`Số cửa hàng mới theo ${granularity === "month" ? "tháng" : granularity === "year" ? "năm" : granularity === "decade" ? "thập kỷ" : "ngày"} trong kỳ`}>
      <ul role="list" className="space-y-3">
        {growth.map((point, index) => {
          const label =
            point.label?.trim() ||
            point.month?.trim() ||
            point.period?.trim() ||
            (point.date ? formatVnDate(point.date) : "") ||
            `Kỳ ${index + 1}`;
          const value = Number(point.new_tenants ?? point.tenants ?? 0);
          const width = max > 0 ? Math.round((value / max) * 100) : 0;
          return (
            <li key={`${label}-${index}`} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate">{label}</span>
                <span className="shrink-0 tabular-nums font-semibold">{dashboardNumberFmt.format(value)}</span>
              </div>
              <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                <div className="h-full rounded-full bg-[var(--sa-accent)]" style={{ width: `${width}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
