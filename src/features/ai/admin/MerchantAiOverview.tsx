"use client";

import Link from "next/link";
import type { useMerchantAiOverview } from "./useMerchantAiOverview";
import { adminTopicLinks } from "../contract";

const itemGate: Record<string, string[]> = {
  open_orders: ["orders"],
  low_stock: ["inventory"],
  reconciliations: ["orders"],
  cod_pending: ["orders"],
  receipts: ["revenue"],
  top_products: ["products", "orders"],
  inventory_movements: ["inventory"],
  orders: ["orders"],
  revenue: ["revenue"],
  products: ["products"],
  promotions: ["promotions"],
};

export default function MerchantAiOverview({ query, capabilities, can }: {
  query: ReturnType<typeof useMerchantAiOverview>;
  capabilities: readonly string[];
  can: (permission: string) => boolean;
}) {
  const data = query.data;
  const items = data?.items.filter((item) => {
    const required = Object.prototype.hasOwnProperty.call(itemGate, item.key) ? itemGate[item.key] : undefined;
    return required?.every((key) => capabilities.includes(key));
  }) ?? [];

  return (
    <section aria-label="Tóm tắt cửa hàng" className="space-y-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-[var(--app-card-foreground)]">Tóm tắt cửa hàng</h3>
        <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching}
          className="min-h-9 rounded-md px-2 text-xs font-semibold text-[var(--app-accent-foreground)] underline underline-offset-2 disabled:opacity-50">
          Làm mới
        </button>
      </div>
      {query.isPending ? <p role="status" className="text-xs text-[var(--app-muted-foreground)]">Đang tải tóm tắt...</p> :
       query.isError ? <p role="alert" className="text-xs text-[var(--app-danger)]">Không tải được tóm tắt hoặc bạn không có quyền xem. Hãy thử làm mới.</p> :
       data ? <>
         <p className="text-xs text-[var(--app-muted-foreground)]">{data.period_label} · cập nhật lúc {new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(data.generated_at))}</p>
         {items.length ? <ul className="divide-y divide-[var(--app-border)]">
            {items.map((item) => {
              const link = adminTopicLinks(item.key, can)[0];
              return <li key={item.key} className="space-y-0.5 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <span className="text-xs font-medium text-[var(--app-muted-foreground)]">{item.label}</span>
                  <strong className="break-all tabular-nums text-[var(--app-card-foreground)]">{item.value}</strong>
                </div>
                <p className="text-xs text-[var(--app-muted-foreground)]">{item.detail}</p>
                {link && <Link className="text-xs font-medium text-[var(--app-accent-foreground)] underline underline-offset-2" href={link.href}>{link.label}</Link>}
              </li>;
            })}
         </ul> : <p className="text-xs text-[var(--app-muted-foreground)]">Chưa có chỉ số phù hợp với các quyền và chủ đề đang bật.</p>}
       </> : null}
    </section>
  );
}
