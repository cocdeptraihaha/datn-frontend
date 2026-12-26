"use client";

import Link from "next/link";
import { Notice, Panel, SA_FOCUS } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { alertSummary, type DashboardAlert } from "./types";

export default function AlertsPanel({ alerts }: { alerts: DashboardAlert[] | null | undefined }) {
  const access = useSuperAdminAccess();
  const permissions = {
    expired_subscriptions: PERMISSIONS.subscriptionsView,
    suspended_tenants: PERMISSIONS.tenantsView,
    open_support_tickets: PERMISSIONS.ticketsView,
    open_system_alerts: PERMISSIONS.systemHealthView,
  };
  return (
    <Panel title="Cảnh báo vận hành" description="Các mục cần theo dõi hoặc xử lý ngay">
      {alerts == null ? (
        <Notice tone="muted">Chưa có dữ liệu cảnh báo vận hành.</Notice>
      ) : alerts.length > 0 ? (
        <ul role="list" className="grid gap-2 sm:grid-cols-2">
          {alerts.map((alert, index) => {
            const summary = alertSummary(alert);
            const permission = permissions[alert.type as keyof typeof permissions];
            return (
              <li key={alert.id ?? `${alert.type ?? index}-${index}`}>
                <Notice tone={summary.tone} title={summary.title}>
                  {summary.text}
                  {summary.href && permission && access.can(permission) ? (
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
        <Notice tone="success">Không có cảnh báo vận hành đang mở.</Notice>
      )}
    </Panel>
  );
}
