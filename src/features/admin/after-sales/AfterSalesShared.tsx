"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, FileText } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  AFTER_SALES_EVENT_LABELS,
  afterSalesStatusLabel,
  afterSalesStatusTone,
  evidenceKind,
  itemDisplayLabel,
  itemLineValue,
  replacementLabel,
} from "./after-sales-utils";
import { fetchAfterSalesEvidenceBlob } from "./api";
import type {
  AfterSalesEvidenceView,
  AfterSalesHistoryEntry,
  AfterSalesRequestItem,
} from "./types";

export function AfterSalesStatusBadge({ status }: { status: unknown }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${afterSalesStatusTone(
        status,
      )}`}
    >
      {afterSalesStatusLabel(status)}
    </span>
  );
}

function AfterSalesEvidenceThumb({
  item,
  tenantId,
}: {
  item: AfterSalesEvidenceView;
  tenantId: string;
}) {
  const kind = evidenceKind(item);
  const directUrl = item.url || item.thumbnail_url || null;
  const id = item.id;
  const blobQuery = useQuery({
    queryKey: ["admin", "after-sales", "evidence", tenantId, String(id ?? "")],
    queryFn: () => fetchAfterSalesEvidenceBlob(id as string | number, tenantId),
    enabled: !directUrl && id !== undefined && id !== null,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const blobUrl = useMemo(
    () => (blobQuery.data ? URL.createObjectURL(blobQuery.data) : null),
    [blobQuery.data],
  );

  useEffect(
    () => () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    },
    [blobUrl],
  );

  const url = directUrl ?? blobUrl;
  const isVideo = kind === "video" || item.mime_type?.startsWith("video/");
  const isPdf = item.mime_type === "application/pdf" || kind === "refund_receipt_pdf";

  if (!url) {
    return (
      <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] text-[10px] text-[var(--app-muted-foreground)]">
        {blobQuery.isLoading ? "Đang tải…" : "Không tải được"}
      </div>
    );
  }
  if (isVideo) {
    return (
      <li className="h-20 w-20 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]">
        <video src={url} controls className="h-full w-full object-cover" />
      </li>
    );
  }
  if (isPdf) {
    return (
      <li className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] text-[10px] text-[var(--app-card-foreground)]">
        <FileText className="h-5 w-5" aria-hidden="true" />
        <a href={url} target="_blank" rel="noreferrer" className="underline">
          Chứng từ
        </a>
      </li>
    );
  }
  return (
    <li className="h-20 w-20 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]">
      <a href={url} target="_blank" rel="noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={item.original_name || item.name || "Bằng chứng"}
          className="h-full w-full object-cover"
        />
      </a>
    </li>
  );
}

export function AfterSalesEvidenceGallery({
  evidence,
  tenantId,
}: {
  evidence: AfterSalesEvidenceView[] | null | undefined;
  tenantId: string;
}) {
  const rows = Array.isArray(evidence) ? evidence : [];
  if (rows.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-[var(--app-card-foreground)]">
        Bằng chứng
      </p>
      <ul className="flex flex-wrap gap-2">
        {rows.map((item, index) => (
          <AfterSalesEvidenceThumb
            key={String(item.id ?? item.url ?? index)}
            item={item}
            tenantId={tenantId}
          />
        ))}
      </ul>
    </div>
  );
}

const ACTOR_LABELS: Record<string, string> = {
  customer: "Khách hàng",
  customer_email_link: "Khách hàng (qua email)",
  user: "Nhân viên",
  system: "Hệ thống",
};

function historyLabel(entry: AfterSalesHistoryEntry): string {
  if (entry.label) return entry.label;
  const eventType = entry.event_type ? String(entry.event_type) : "";
  if (eventType && AFTER_SALES_EVENT_LABELS[eventType]) {
    return AFTER_SALES_EVENT_LABELS[eventType];
  }
  if (entry.status) return afterSalesStatusLabel(entry.status);
  if (entry.to_status) return afterSalesStatusLabel(entry.to_status);
  if (eventType) return eventType.replace(/_/g, " ");
  return "Cập nhật";
}

export function AfterSalesTimeline({
  timeline,
  history,
}: {
  timeline?: AfterSalesHistoryEntry[] | null;
  history?: AfterSalesHistoryEntry[] | null;
}) {
  const entries = [
    ...(history ?? []),
    ...(timeline ?? []),
  ]
    .filter(
      (entry) =>
        entry &&
        (entry.created_at ||
          entry.event_type ||
          entry.status ||
          entry.note ||
          entry.to_status),
    )
    .slice()
    .sort((a, b) => {
      const left = a.created_at ? new Date(a.created_at).getTime() : 0;
      const right = b.created_at ? new Date(b.created_at).getTime() : 0;
      return left - right;
    });
  if (entries.length === 0) {
    return (
      <p className="text-xs text-[var(--app-muted-foreground)]">
        Chưa có lịch sử xử lý.
      </p>
    );
  }
  return (
    <ol className="space-y-2 border-l border-[var(--app-border)] pl-3">
      {entries.map((entry, index) => (
        <li
          key={`${entry.id ?? index}-${entry.created_at ?? ""}`}
          className="text-xs"
        >
          <p className="font-semibold text-[var(--app-card-foreground)]">
            {historyLabel(entry)}
          </p>
          {entry.from_status && entry.to_status && entry.from_status !== entry.to_status ? (
            <p className="mt-0.5 text-[var(--app-muted-foreground)]">
              {afterSalesStatusLabel(entry.from_status)} →{" "}
              {afterSalesStatusLabel(entry.to_status)}
            </p>
          ) : null}
          {entry.note ? (
            <p className="mt-0.5 break-words text-[var(--app-muted-foreground)]">
              {entry.note}
            </p>
          ) : null}
          <p className="mt-0.5 text-[var(--app-muted-foreground)]">
            {entry.actor_type
              ? `${ACTOR_LABELS[String(entry.actor_type)] ?? entry.actor_type} · `
              : ""}
            {entry.created_at ? formatDateTime(entry.created_at) : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function AfterSalesItemsTable({
  items,
  showReplacement = true,
  showReceived = false,
}: {
  items: AfterSalesRequestItem[] | null | undefined;
  showReplacement?: boolean;
  showReceived?: boolean;
}) {
  const rows = Array.isArray(items) ? items : [];
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--app-border)]">
      <table className="w-full text-left text-xs">
        <thead className="bg-[var(--app-muted)] text-[11px] uppercase tracking-wide text-[var(--app-muted-foreground)]">
          <tr>
            <th className="px-3 py-2 font-semibold">Sản phẩm</th>
            <th className="px-3 py-2 text-right font-semibold">SL</th>
            {showReceived ? (
              <th className="px-3 py-2 text-right font-semibold">SL nhận</th>
            ) : null}
            {showReplacement ? (
              <th className="px-3 py-2 font-semibold">Sản phẩm thay thế</th>
            ) : null}
            <th className="px-3 py-2 text-right font-semibold">Giá trị</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--app-border)]">
          {rows.map((item, index) => {
            const total = itemLineValue(item);
            return (
              <tr key={`${item.order_item_id}-${index}`}>
                <td className="px-3 py-2 text-[var(--app-card-foreground)]">
                  {itemDisplayLabel(item)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {item.quantity}
                </td>
                {showReceived ? (
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.received_quantity ?? "—"}
                  </td>
                ) : null}
                {showReplacement ? (
                  <td className="px-3 py-2 text-[var(--app-muted-foreground)]">
                    {replacementLabel(item)}
                  </td>
                ) : null}
                <td className="px-3 py-2 text-right tabular-nums font-semibold text-[var(--app-card-foreground)]">
                  {total > 0 ? formatMoney(total) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function CopyField({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        toast.success("Đã sao chép.");
        window.setTimeout(() => setCopied(false), 1500);
      } else {
        toast.error("Trình duyệt không hỗ trợ sao chép.");
      }
    } catch (error) {
      console.error("[admin-after-sales] copy failed", error);
      toast.error("Không thể sao chép.");
    }
  };
  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
          {label}
        </p>
        <p
          className={`break-all text-sm text-[var(--app-card-foreground)] ${
            strong ? "font-bold" : "font-medium"
          }`}
        >
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`Sao chép ${label}`}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

export const afterSalesInputClass =
  "w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60";

export const afterSalesPrimaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

export const afterSalesSecondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

export const afterSalesDangerButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger)] transition-colors hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";
