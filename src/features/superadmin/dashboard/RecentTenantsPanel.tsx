"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyBlock, SA_FOCUS, SA_LINK, SA_MUTED, SA_PANEL, SA_TD, SA_TH, StatusBadge, TableShell } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatVnDate } from "@/lib/date-utils";
import type { RecentTenant } from "./types";

export default function RecentTenantsPanel({ recent, canView = true }: { recent: RecentTenant[]; canView?: boolean }) {
  return (
    <div className={cn(SA_PANEL, "p-4 sm:p-5 lg:col-span-2")}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Cửa hàng mới</h2>
        {canView ? <Link href="/superadmin/tenants" className={cn(SA_LINK, SA_FOCUS)}>
          Xem tất cả
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link> : null}
      </div>
      {recent.length > 0 ? (
        <TableShell label="Bảng cửa hàng mới">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--sa-border)]">
                <th scope="col" className={SA_TH}>Cửa hàng</th>
                <th scope="col" className={SA_TH}>Domain</th>
                <th scope="col" className={SA_TH}>Gói cước</th>
                <th scope="col" className={SA_TH}>Ngày tạo</th>
                <th scope="col" className={cn(SA_TH, "text-right")}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((tenant) => {
                const storeName = tenant.store_name?.trim() || tenant.data?.store_name?.trim();
                const label = storeName || tenant.domains?.[0]?.domain?.trim() || tenant.id;
                return (
                  <tr key={tenant.id} className="border-b border-[var(--sa-border)] last:border-0">
                    <td className={SA_TD}>
                      {canView ? <Link
                        href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                        title={label}
                        className={cn("block max-w-[220px] truncate font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                      >
                        {label}
                      </Link> : <span className="font-medium">{label}</span>}
                      {tenant.users?.[0] ? (
                        <span className={cn("mt-0.5 block max-w-[220px] truncate text-xs", SA_MUTED)}>
                          {tenant.users[0].name || tenant.users[0].email}
                        </span>
                      ) : null}
                    </td>
                    <td className={cn(SA_TD, SA_MUTED)}>
                      <span className="block max-w-[180px] truncate">
                        {tenant.domains?.[0]?.domain || "Chưa gắn domain"}
                      </span>
                    </td>
                    <td className={SA_TD}>{tenant.active_subscription?.plan?.name || "Chưa gán"}</td>
                    <td className={cn(SA_TD, SA_MUTED)}>
                      {tenant.created_at ? formatVnDate(tenant.created_at) : "—"}
                    </td>
                    <td className={cn(SA_TD, "text-right")}>
                      <StatusBadge status={tenant.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableShell>
      ) : (
        <EmptyBlock>Chưa có cửa hàng nào.</EmptyBlock>
      )}
    </div>
  );
}
