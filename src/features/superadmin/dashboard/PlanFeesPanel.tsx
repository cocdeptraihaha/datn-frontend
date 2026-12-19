"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { Notice, Panel, SA_FOCUS, SA_LINK, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { compactFee, monthLabel, type PlanFeeMonth } from "./types";

export default function PlanFeesPanel({ months, endpoint }: { months: PlanFeeMonth[]; endpoint: string }) {
  const current = months.at(-1);
  if (months.length === 0 || !current) {
    return (
      <Panel title="Phí gói ghi nhận theo tháng (mô phỏng)">
        <Notice tone="muted">Chưa có dữ liệu phí gói từ API ({endpoint}).</Notice>
      </Panel>
    );
  }

  const amounts = months.map(({ amount }) => amount);
  const min = Math.min(0, ...amounts);
  const max = Math.max(min === 0 ? 1 : 0, ...amounts);
  const range = max - min || 1;
  const zero = (max / range) * 100;

  return (
    <Panel
      title="Phí gói ghi nhận trong tháng (mô phỏng)"
      description={`${monthLabel(current.month)} · VND · sáu tháng gần nhất`}
      actions={
        <Link href="/superadmin/invoices" className={cn(SA_LINK, SA_FOCUS)}>
          Xem hóa đơn nền tảng
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      }
    >
      <p className="text-3xl font-semibold tabular-nums tracking-tight">{formatMoney(current.amount)}</p>
      <figure className="mt-4" aria-label="Biểu đồ phí gói theo tháng">
        <ul role="list" className="grid grid-cols-6 gap-x-1 sm:gap-x-3">
          {months.map(({ month, amount }) => {
            const top = ((max - Math.max(amount, 0)) / range) * 100;
            const height = (Math.abs(amount) / range) * 100;
            return (
              <li key={month} className="min-w-0 text-center">
                <div aria-hidden="true" className="relative h-24 sm:h-32">
                  <span
                    className="absolute inset-x-0 border-t border-dashed border-[var(--sa-border)]"
                    style={{ top: `${zero}%` }}
                  />
                  {amount !== 0 ? (
                    <span
                      className="absolute inset-x-[18%] rounded-sm bg-[var(--sa-accent)]"
                      style={{ top: `${top}%`, height: `${height}%` }}
                    />
                  ) : null}
                </div>
                <span aria-hidden="true" className="mt-2 block break-words text-xs font-semibold tabular-nums">
                  {compactFee.format(amount)}
                </span>
                <span aria-hidden="true" className={cn("mt-0.5 block text-[10px] tabular-nums sm:text-xs", SA_MUTED)}>
                  {monthLabel(month)}
                </span>
                <span className="sr-only">
                  {monthLabel(month)}: {formatMoney(amount)}
                </span>
              </li>
            );
          })}
        </ul>
      </figure>
      <p className={cn("mt-3 text-xs leading-5", SA_MUTED)}>
        Mọi khoản trong biểu đồ đều là giao dịch mô phỏng (sandbox), không phải doanh thu thật. Chỉ mở thu tiền thật sau khi chốt giá, chu kỳ, nhà cung cấp, gia hạn, hoàn tiền và quá hạn.
      </p>
    </Panel>
  );
}
