"use client";

import { UserCheck, Users, Wallet } from "lucide-react";
import { StatCard } from "@/components/admin/AdminUI";
import { formatMoney } from "@/lib/format";
import type { Customer, CustomerSummary } from "./types";

export default function CustomersSummaryCards({
  summary,
  customers,
}: {
  summary: CustomerSummary | undefined;
  customers: Customer[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard
        label="Tổng khách hàng"
        value={String(summary?.total_customers ?? 0)}
        icon={Users}
        hint="Toàn bộ hồ sơ khách"
        spark={customers.map((customer) => customer.orders_count)}
        sparkColor="var(--app-info)"
        iconClassName="bg-[var(--app-info-bg)] text-[var(--app-info)]"
      />
      <StatCard
        label="Khách đã mua"
        value={String(summary?.buyers ?? 0)}
        icon={UserCheck}
        hint="Có ít nhất 1 đơn không bị hủy"
        spark={customers.map((customer) =>
          customer.orders_count > 0 ? 1 : 0,
        )}
      />
      <StatCard
        label="Tổng doanh thu"
        value={formatMoney(summary?.total_spent ?? 0)}
        icon={Wallet}
        hint="Từ đơn chưa bị hủy"
        spark={customers.map((customer) => customer.total_spent)}
        sparkColor="var(--app-info)"
        iconClassName="bg-[var(--app-info-bg)] text-[var(--app-info)]"
      />
    </div>
  );
}
