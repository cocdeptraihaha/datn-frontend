"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, ShieldCheck } from "lucide-react";
import { useMerchantEntitlements } from "./useMerchantEntitlements";
import {
  ENTITLEMENT_FEATURES, ENTITLEMENT_RESOURCES, FEATURE_LABELS, RESOURCE_LABELS,
  quotaDisplay, subscriptionStatusLabel, type EntitlementGate, type EntitlementResource,
  type MerchantEntitlements,
} from "./merchant-entitlements";

const linkClass = "font-semibold text-[var(--app-primary)] underline underline-offset-2";

type Read = ReturnType<typeof useMerchantEntitlements>;

export function QuotaNotice({ read, resource, gate }: {
  read: Read; resource: "products" | "staff" | "storage_mb"; gate: EntitlementGate;
}) {
  const summary = read.data ? quotaDisplay(read.data, resource) : null;
  return <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 text-sm" aria-live="polite">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <span className="font-semibold text-[var(--app-card-foreground)]">{RESOURCE_LABELS[resource]}</span>
        {summary ? <span className="ml-2 tabular-nums text-[var(--app-muted-foreground)]">{summary.label} · {summary.status}</span> : null}
      </div>
      {read.role === "owner" ? <Link href="/admin/subscription" className={linkClass}>Xem hạn mức gói cước</Link> : null}
    </div>
    {gate.reason ? <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{gate.reason}{read.role !== "owner" && gate.state !== "checking" && gate.state !== "permission" ? " Liên hệ chủ cửa hàng." : ""}</p> : null}
    {read.isError ? <button type="button" className="mt-2 text-xs underline" onClick={() => void read.refresh()}>Thử tải hạn mức lại</button> : null}
  </div>;
}

function Metric({ data, resource }: { data: MerchantEntitlements; resource: EntitlementResource }) {
  const item = quotaDisplay(data, resource);
  return <article className="space-y-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)]/40 p-4">
    <h3 className="text-xs font-semibold text-[var(--app-muted-foreground)]">{RESOURCE_LABELS[resource]}</h3>
    {data.active ? <p className="text-[11px] text-[var(--app-muted-foreground)]">{Object.hasOwn(data.overrides, resource) ? "Ngoại lệ được cấp" : "Theo gói"}</p> : null}
    <p className="break-words font-semibold tabular-nums text-[var(--app-card-foreground)]">{data.active || item.monitoring ? item.label : `${item.label.split(" / ")[0]} / Gói không hiệu lực`}</p>
    {data.active && item.percent !== null ? <progress aria-label={`Mức sử dụng ${RESOURCE_LABELS[resource]}`} value={item.percent} max={100} className="h-2 w-full accent-[var(--app-primary)]" /> : null}
    <p className={`text-xs ${item.over || item.full ? "text-[var(--app-warning)]" : "text-[var(--app-muted-foreground)]"}`}>{data.active || item.monitoring ? item.status : "Tạm khóa thêm mới"}</p>
  </article>;
}

export default function MerchantEntitlementSummary({ read }: { read: Read }) {
  const data = read.data;
  return <section className="admin-card space-y-4 p-5" aria-labelledby="entitlement-summary-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="entitlement-summary-heading" className="flex items-center gap-2 font-semibold text-[var(--app-card-foreground)]"><ShieldCheck className="h-4 w-4" aria-hidden /> Quyền và hạn mức hiệu lực</h2>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">Hạn mức theo cửa hàng, bao gồm ngoại lệ do nền tảng cấp. Quyền nhân viên vẫn được phân riêng.</p>
      </div>
      <button type="button" onClick={() => void read.refresh()} disabled={read.isFetching} className="inline-flex items-center gap-2 rounded-lg border border-[var(--app-border)] px-3 py-2 text-xs font-semibold disabled:opacity-50"><RefreshCw className="h-4 w-4" aria-hidden /> Làm mới hạn mức</button>
    </div>
    {read.isPending && !data ? <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải quyền và hạn mức.</p> :
      read.isError || !data ? <p role="alert" className="text-sm text-[var(--app-danger)]">Không tải được hạn mức hiệu lực. Không thể kết luận rằng cửa hàng không bị giới hạn.</p> :
      <>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong>{data.plan?.name || "Chưa xác định gói"}</strong>
          <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 text-xs font-medium">{subscriptionStatusLabel(data.status)}</span>
          {data.ends_at ? <span className="text-xs text-[var(--app-muted-foreground)]">Hết hạn: {new Date(data.ends_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span> : null}
        </div>
        {!data.active ? <p role="status" className="flex gap-2 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-sm text-[var(--app-warning)]"><AlertTriangle className="h-5 w-5 shrink-0" aria-hidden /> Gói cước chưa có hiệu lực. Dữ liệu hiện có vẫn được giữ nguyên; không thể mở thêm tài nguyên hoặc dùng tính năng AI cho đến khi gói có hiệu lực.</p> : null}
        <div className="grid gap-3 sm:grid-cols-3">
          {ENTITLEMENT_RESOURCES.slice(0, 3).map(resource => <Metric key={resource} data={data} resource={resource} />)}
        </div>
        <p className="text-xs text-[var(--app-muted-foreground)]">Nhân viên bao gồm thành viên và lời mời còn hiệu lực, không tính chủ cửa hàng. Xem, sửa và xóa dữ liệu hiện có vẫn khả dụng khi chạm hạn mức.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {ENTITLEMENT_RESOURCES.slice(3).map(resource => <Metric key={resource} data={data} resource={resource} />)}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Tính năng AI trong gói</h3>
          <ul className="grid gap-2 sm:grid-cols-3">
            {ENTITLEMENT_FEATURES.map(feature => <li key={feature} className="rounded-lg border border-[var(--app-border)] p-3 text-xs"><p className="font-medium">{FEATURE_LABELS[feature]}</p><p className="mt-1 text-[var(--app-muted-foreground)]">{data.active && data.features[feature] ? "Có trong gói" : "Không khả dụng trong gói hiện tại"}</p></li>)}
          </ul>
          <p className="mt-2 text-xs text-[var(--app-muted-foreground)]">Có trong gói không đồng nghĩa với đã bật: còn phụ thuộc vào cấu hình và quyền của người dùng.</p>
        </div>
      </>}
  </section>;
}
