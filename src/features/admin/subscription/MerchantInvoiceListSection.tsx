"use client";

import { RefreshCw } from "lucide-react";
import {
  MERCHANT_INVOICE_STATUS,
  formatBillingDate,
  formatBillingDateTime,
  formatBillingMoney,
  type MerchantInvoice,
} from "@/components/admin/MerchantBillingCards";
import { cn } from "@/lib/utils";
import {
  INVOICE_STATUS_OPTIONS,
  buttonSecondary,
  statusBadgeClass,
} from "./subscription-utils";

export default function MerchantInvoiceListSection({
  tenantId,
  tenantName,
  invoicesPending,
  invoicesError,
  invoicesErrorMessage,
  invoicesFetching,
  invoices,
  pageInfo,
  statusFilter,
  onStatusChange,
  page,
  onPageChange,
  onRefetchInvoices,
  onSelectInvoice,
}: {
  tenantId: string;
  tenantName: string | null;
  invoicesPending: boolean;
  invoicesError: boolean;
  invoicesErrorMessage: string | null;
  invoicesFetching: boolean;
  invoices: MerchantInvoice[];
  pageInfo: { page: number; lastPage: number; total: number };
  statusFilter: string;
  onStatusChange: (value: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  onRefetchInvoices: () => void;
  onSelectInvoice: (id: number) => void;
}) {
  return (
    <section
      aria-labelledby="merchant-invoices-heading"
      className="admin-card p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="merchant-invoices-heading"
            className="text-base font-semibold text-[var(--app-card-foreground)]"
          >
            Hóa đơn gói cước của cửa hàng
          </h2>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Chỉ hiển thị hóa đơn thuộc cửa hàng đang chọn. Mọi hóa đơn đều là
            sandbox.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label
              htmlFor="merchant-invoice-status"
              className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
            >
              Trạng thái
            </label>
            <select
              id="merchant-invoice-status"
              value={statusFilter}
              onChange={(event) => onStatusChange(event.target.value)}
              className="mt-1.5 min-h-[40px] rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-sm text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {INVOICE_STATUS_OPTIONS.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={onRefetchInvoices}
            disabled={invoicesFetching}
            className={buttonSecondary}
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                invoicesFetching && "animate-spin",
              )}
              aria-hidden="true"
            />
            Làm mới danh sách
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--app-border)] text-xs uppercase tracking-wide text-[var(--app-muted-foreground)]">
              <th scope="col" className="px-3 py-2 font-semibold">
                Hóa đơn
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Gói
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Số tiền
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Trạng thái
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Hạn / thanh toán
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody>
            {invoicesPending ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-sm text-[var(--app-muted-foreground)]"
                  role="status"
                >
                  Đang tải hóa đơn của cửa hàng…
                </td>
              </tr>
            ) : invoicesError ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-sm text-[var(--app-danger)]"
                >
                  {invoicesErrorMessage}
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-sm text-[var(--app-muted-foreground)]"
                >
                  Cửa hàng chưa có hóa đơn nào phù hợp.
                </td>
              </tr>
            ) : (
              invoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  className="border-b border-[var(--app-border)] last:border-0"
                >
                  <td className="px-3 py-3 align-top">
                    <p className="break-all font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
                      {invoice.invoice_number || `#${invoice.id}`}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                      {invoice.tenant?.name || tenantName || tenantId}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top text-sm text-[var(--app-card-foreground)]">
                    {invoice.plan?.name?.trim() || "—"}
                  </td>
                  <td className="px-3 py-3 text-right align-top font-semibold tabular-nums text-[var(--app-card-foreground)]">
                    {formatBillingMoney(invoice.amount)}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                        statusBadgeClass(invoice.status),
                      )}
                    >
                      {MERCHANT_INVOICE_STATUS[invoice.status || ""] ??
                        invoice.status ??
                        "—"}
                    </span>
                  </td>
                  <td className="px-3 py-3 align-top text-xs text-[var(--app-muted-foreground)]">
                    <p>Hạn: {formatBillingDateTime(invoice.expires_at)}</p>
                    {invoice.paid_at ? (
                      <p>Trả: {formatBillingDateTime(invoice.paid_at)}</p>
                    ) : null}
                    <p>
                      Kỳ: {formatBillingDate(invoice.billing_start)} –{" "}
                      {formatBillingDate(invoice.billing_end)}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-right align-top">
                    <button
                      type="button"
                      onClick={() => onSelectInvoice(invoice.id)}
                      className={buttonSecondary}
                    >
                      {invoice.status === "pending"
                        ? "Thanh toán / chi tiết"
                        : "Xem chi tiết"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!invoicesPending && !invoicesError ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--app-muted-foreground)]">
          <span>
            {pageInfo.total.toLocaleString("vi-VN")} hóa đơn · Trang{" "}
            {pageInfo.page}/{pageInfo.lastPage}
          </span>
          {pageInfo.lastPage > 1 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={page <= 1}
                className={buttonSecondary}
              >
                Trang trước
              </button>
              <button
                type="button"
                onClick={() =>
                  onPageChange(Math.min(pageInfo.lastPage, page + 1))
                }
                disabled={page >= pageInfo.lastPage}
                className={buttonSecondary}
              >
                Trang sau
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
