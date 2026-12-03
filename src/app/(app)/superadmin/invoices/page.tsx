"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  AlertCircle,
  FileText,
  Loader2,
  RotateCcw,
  Store,
  X,
} from "lucide-react";
import { TablePagination } from "@/components/admin/TablePagination";
import { adminPageInfo, adminRows, useSuperadminListQuery } from "@/lib/queries";

const PAGE_SIZE = 15;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)]";

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "pending", label: "Chờ thanh toán" },
  { value: "failed", label: "Thất bại" },
] as const;

type InvoiceRow = {
  id: number;
  invoice_number: string;
  amount: string;
  status: string;
  billing_start: string | null;
  billing_end: string | null;
  paid_at: string | null;
  created_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

const STATUS_META: Record<string, { label: string; className: string }> = {
  paid: {
    label: "Đã thanh toán",
    className:
      "border-[color:var(--sa-accent)] bg-[var(--sa-panel-raised)] text-[var(--sa-accent)]",
  },
  pending: {
    label: "Chờ thanh toán",
    className: "border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] text-[var(--sa-warning)]",
  },
  failed: {
    label: "Thất bại",
    className: "border-[color:var(--sa-danger)] bg-[var(--sa-panel-raised)] text-[var(--sa-danger)]",
  },
};

const amountFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function formatDateOnly(value?: string | null): string {
  if (!value) return "—";
  const match = DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

function formatBillingPeriod(start?: string | null, end?: string | null): string {
  if (!start && !end) return "—";
  if (start && end) return `${formatDateOnly(start)} – ${formatDateOnly(end)}`;
  if (start) return `Từ ${formatDateOnly(start)}`;
  return `Đến ${formatDateOnly(end)}`;
}

function formatAmount(value?: string | null): string {
  if (!value) return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? amountFormatter.format(amount) : "—";
}

function StatusBadge({ status }: { status: string }) {
  const meta = Object.hasOwn(STATUS_META, status) ? STATUS_META[status] : undefined;
  return (
    <span
      className={`inline-flex min-h-8 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${meta?.className ?? "border-[var(--sa-border)] bg-[var(--sa-panel-raised)] text-[var(--sa-text)]"}`}
    >
      {meta?.label ?? "Không xác định"}
    </span>
  );
}

function InvoicesByTenant() {
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("tenant_id")?.trim() || null;
  return <InvoicesContent key={tenantId ?? ""} tenantId={tenantId} />;
}

function InvoicesContent({ tenantId }: { tenantId: string | null }) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const { data, isError, isFetching, isLoading, refetch } = useSuperadminListQuery(
    "invoices",
    {
      page,
      per_page: PAGE_SIZE,
      ...(status ? { status } : {}),
      ...(tenantId ? { tenant_id: tenantId } : {}),
    },
  );
  const rows = adminRows<InvoiceRow>(data);
  const info = adminPageInfo(data);

  const emptyMessage = tenantId
    ? `Không có hóa đơn nào cho cửa hàng ${tenantId}.`
    : status
      ? "Không có hóa đơn nào khớp bộ lọc trạng thái."
      : "Chưa có hóa đơn nào.";

  const handleStatusChange = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  return (
    <section className="space-y-4" aria-labelledby="platform-invoices-heading">
      <div>
        <h1
          id="platform-invoices-heading"
          className="text-xl font-semibold text-[var(--sa-text)]"
        >
          Hóa đơn nền tảng
        </h1>
      </div>

      {tenantId ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-4 py-3 text-sm">
          <Store className="h-4 w-4 shrink-0 text-[var(--sa-muted)]" aria-hidden="true" />
          <span className="text-[var(--sa-text)]">
            Đang lọc theo cửa hàng:{" "}
            <span className="break-all font-mono font-medium">{tenantId}</span>
          </span>
          <Link
            href="/superadmin/invoices"
            className={`inline-flex min-h-11 items-center gap-1 rounded-lg font-medium text-[var(--sa-accent)] underline-offset-4 hover:underline ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Bỏ lọc cửa hàng
          </Link>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="invoice-status" className="text-sm font-medium text-[var(--sa-text)]">
            Trạng thái
          </label>
          <select
            id="invoice-status"
            value={status}
            onChange={(event) => handleStatusChange(event.target.value)}
            className={`min-h-11 w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm text-[var(--sa-text)] sm:w-56 ${FOCUS_RING}`}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-[var(--sa-muted)]" aria-live="polite">
          {isFetching && !isLoading
            ? "Đang cập nhật…"
            : info
              ? `${info.total.toLocaleString("vi-VN")} hóa đơn`
              : ""}
        </p>
      </div>

      {isError ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-[color:var(--sa-danger)] bg-[var(--sa-panel-raised)] p-4 text-sm text-[var(--sa-text)]"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 text-[var(--sa-danger)]" aria-hidden="true" />
            Không tải được danh sách hóa đơn.
          </span>
          <button
            type="button"
            onClick={() => refetch()}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 font-medium text-[var(--sa-text)] ${FOCUS_RING}`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : isLoading ? (
        <div
          role="status"
          className="flex min-h-32 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-6 text-sm text-[var(--sa-muted)]"
        >
          <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          Đang tải danh sách hóa đơn…
        </div>
      ) : rows.length === 0 ? (
        <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-6 text-center text-sm text-[var(--sa-muted)]">
          <FileText className="h-5 w-5" aria-hidden="true" />
          <p>{emptyMessage}</p>
          {tenantId ? (
            <Link
              href="/superadmin/invoices"
              className={`inline-flex min-h-11 items-center rounded-lg font-medium text-[var(--sa-accent)] underline-offset-4 hover:underline ${FOCUS_RING}`}
            >
              Xem tất cả hóa đơn
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] md:block">
            <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
              <caption className="sr-only">
                Danh sách hóa đơn nền tảng của các cửa hàng
              </caption>
              <thead className="bg-[var(--sa-panel-raised)] text-xs uppercase text-[var(--sa-muted)]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Số hóa đơn</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Cửa hàng</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Gói</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Số tiền</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Kỳ thanh toán</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Ngày thanh toán</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--sa-border)] last:border-b-0">
                    <td className="break-all px-4 py-3 font-mono font-medium text-[var(--sa-text)]">
                      {row.invoice_number?.trim() || "—"}
                    </td>
                    <td className="px-4 py-2">
                      {row.tenant ? (
                        <Link
                          href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
                          className={`inline-flex min-h-11 items-center gap-2 rounded-lg font-medium text-[var(--sa-accent)] underline-offset-4 hover:underline ${FOCUS_RING}`}
                        >
                          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="break-words">
                            {row.tenant.name?.trim() || "Cửa hàng chưa đặt tên"}
                          </span>
                        </Link>
                      ) : (
                        <span className="inline-flex min-h-11 items-center text-[var(--sa-muted)]">
                          Chưa gắn cửa hàng
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--sa-text)]">
                      {row.plan?.name?.trim() || "Chưa gán gói"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-[var(--sa-text)]">
                      {formatAmount(row.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--sa-muted)]">
                      {formatBillingPeriod(row.billing_start, row.billing_end)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--sa-muted)]">
                      {row.paid_at ? formatDateTime(row.paid_at) : "Chưa ghi nhận"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {rows.map((row) => (
              <li
                key={row.id}
                className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="break-all font-mono text-sm font-semibold text-[var(--sa-text)]">
                    {row.invoice_number?.trim() || "—"}
                  </p>
                  <StatusBadge status={row.status} />
                </div>
                <dl className="mt-3 grid grid-cols-1 gap-2 text-sm">
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                    <dt className="text-[var(--sa-muted)]">Cửa hàng</dt>
                    <dd className="min-w-0 text-right text-[var(--sa-text)]">
                      {row.tenant ? (
                        <Link
                          href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
                          className={`inline-flex min-h-11 items-center break-words rounded-lg text-right font-medium text-[var(--sa-accent)] underline-offset-4 hover:underline ${FOCUS_RING}`}
                        >
                          {row.tenant.name?.trim() || "Cửa hàng chưa đặt tên"}
                        </Link>
                      ) : (
                        "Chưa gắn cửa hàng"
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--sa-muted)]">Gói</dt>
                    <dd className="text-right text-[var(--sa-text)]">
                      {row.plan?.name?.trim() || "Chưa gán gói"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--sa-muted)]">Số tiền</dt>
                    <dd className="text-right font-semibold tabular-nums text-[var(--sa-text)]">
                      {formatAmount(row.amount)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--sa-muted)]">Kỳ thanh toán</dt>
                    <dd className="text-right text-[var(--sa-text)]">
                      {formatBillingPeriod(row.billing_start, row.billing_end)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--sa-muted)]">Ngày thanh toán</dt>
                    <dd className="text-right text-[var(--sa-text)]">
                      {row.paid_at ? formatDateTime(row.paid_at) : "Chưa ghi nhận"}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          {info ? (
            <TablePagination
              page={info.page}
              lastPage={info.lastPage}
              perPage={info.perPage}
              total={info.total}
              busy={isFetching}
              itemLabel="hóa đơn"
              onPageChange={setPage}
            />
          ) : null}

          <p className="text-xs text-[var(--sa-muted)]">
            Bản ghi thanh toán mô phỏng cũng có thể mang trạng thái “Đã thanh toán”.
          </p>
        </>
      )}
    </section>
  );
}

function InvoicesFallback() {
  return (
    <section className="space-y-4" aria-busy="true">
      <h1 className="text-xl font-semibold text-[var(--sa-text)]">Hóa đơn nền tảng</h1>
      <div
        role="status"
        className="flex min-h-32 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-6 text-sm text-[var(--sa-muted)]"
      >
        <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
        Đang tải…
      </div>
    </section>
  );
}

export default function PlatformInvoicesPage() {
  return (
    <Suspense fallback={<InvoicesFallback />}>
      <InvoicesByTenant />
    </Suspense>
  );
}
