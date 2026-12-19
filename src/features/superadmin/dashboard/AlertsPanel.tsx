"use client";

import Link from "next/link";
import { Notice, Panel, SA_FOCUS } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { alertSummary, type DashboardAlert } from "./types";

export default function AlertsPanel({ alerts }: { alerts: DashboardAlert[] }) {
  return (
    <Panel title="Cảnh báo vận hành" description="Nguồn: API dashboard">
      {alerts.length > 0 ? (
        <ul role="list" className="space-y-2">
          {alerts.map((alert, index) => {
            const summary = alertSummary(alert);
            return (
              <li key={alert.id ?? `${alert.type ?? index}-${index}`}>
                <Notice tone={summary.tone} title={summary.title}>
                  {summary.text}
                  {summary.href ? (
                    <Link href={summary.href} className={cn("ml-1 inline-flex underline", SA_FOCUS)}>
                      Xem chi tiết
                    </Link>
                  ) : null}
                </Notice>
              </li>
            );
          })}
        </ul>
      ) : (
        <Notice tone="muted">Chưa có nguồn cảnh báo vận hành (API dashboard chưa trả `alerts`).</Notice>
      )}
    </Panel>
  );
}
