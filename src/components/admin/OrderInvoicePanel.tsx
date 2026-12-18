"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Download, FileText, Loader2, Printer, X } from "lucide-react";
import { toast } from "sonner";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import api from "@/lib/api";
import { unwrapEntity, unwrapList, unwrapMessage } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import {
  getApiErrorMessage,
  getFieldError,
  invoiceStatusLabel,
  isInvoiceVoided,
  pickOrderInvoice,
  useOptionalAdminAccess,
  type InvoiceOrderLike,
  type OrderInvoice,
} from "@/components/admin/paymentOperations";

type PaperFormat = "A4" | "K80";

const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const dangerButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger)] transition-colors hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

export default function OrderInvoicePanel({ order }: { order: InvoiceOrderLike }) {
  return <OrderInvoicePanelContent key={order.id} order={order} />;
}

function OrderInvoicePanelContent({ order }: { order: InvoiceOrderLike }) {
  const access = useOptionalAdminAccess();
  const canView = access?.can("invoices.view") ?? false;
  const canCreate = access?.can("invoices.create") ?? false;
  const canPrint = access?.can("invoices.print") ?? false;
  const canVoid = access?.can("invoices.void") ?? false;
  const tenantId = access?.tenantId ?? null;
  const visible = Boolean(access) && (canView || canCreate || canPrint || canVoid);

  const providedInvoice = pickOrderInvoice(order);
  const [localInvoice, setLocalInvoice] = useState<OrderInvoice | null>(null);
  const invoice = localInvoice ?? providedInvoice;
  const [error, setError] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [paper, setPaper] = useState<PaperFormat>("A4");
  const [blobBusy, setBlobBusy] = useState<"print" | "pdf" | null>(null);

  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);

  const lookupTried = useRef(false);

  useEffect(() => {
    if (!visible || !canView || invoice || lookupTried.current) return;
    lookupTried.current = true;

    let cancelled = false;
    void api
      .get("/admin/invoices", {
        params: { order_id: order.id },
        headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
      })
      .then((response) => {
        if (cancelled) return;
        const list = unwrapList<OrderInvoice>(response.data);
        const match =
          list.find((item) => Number(item.order_id) === Number(order.id)) ??
          (list.length === 1 && list[0]?.order_id == null ? list[0] : null);
        if (match) setLocalInvoice(match);
      })
      .catch((lookupError: unknown) => {
        // A missing/failed lookup only hides the previous invoice; issuance and
        // voiding still work when permissions allow them.
        console.error("[order-invoice] lookup error", lookupError);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, canView, invoice, order.id, tenantId]);

  if (!visible) return null;

  const issueInvoice = async () => {
    if (issuing) return;
    setIssuing(true);
    setError(null);
    try {
      const response = await api.post("/admin/invoices", { order_id: order.id });
      const saved = unwrapEntity<OrderInvoice>(response.data);
      if (!saved || typeof saved.id !== "number") {
        throw new Error("Missing invoice in response");
      }
      setLocalInvoice(saved);
      toast.success(unwrapMessage(response.data) || "Đã xuất hóa đơn.");
    } catch (issueError: unknown) {
      console.error("[order-invoice] issue error", issueError);
      const message = getApiErrorMessage(issueError, "Không thể xuất hóa đơn.");
      setError(message);
      toast.error(message);
    } finally {
      setIssuing(false);
    }
  };

  const fetchInvoiceFile = async (kind: "print" | "pdf") => {
    if (!invoice || blobBusy) return;
    setBlobBusy(kind);
    setError(null);
    try {
      const url =
        kind === "print"
          ? `/admin/invoices/${invoice.id}/print`
          : `/admin/invoices/${invoice.id}/pdf`;
      const response = await api.get(url, {
        params: { format: paper },
        responseType: "blob",
        headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
      });
      const payload: unknown = response.data;
      const blob =
        typeof Blob !== "undefined" && payload instanceof Blob
          ? payload
          : new Blob([payload as BlobPart], {
              type: kind === "pdf" ? "application/pdf" : "text/html",
            });
      const objectUrl = URL.createObjectURL(blob);

      if (kind === "print") {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      } else {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `${invoice.invoice_number || `invoice-${invoice.id}`}-${paper}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
      }
    } catch (fileError: unknown) {
      console.error("[order-invoice] file error", fileError);
      const message = getApiErrorMessage(
        fileError,
        kind === "print" ? "Không thể mở bản in hóa đơn." : "Không thể tải PDF hóa đơn.",
      );
      setError(message);
      toast.error(message);
    } finally {
      setBlobBusy(null);
    }
  };

  const openVoidDialog = () => {
    setVoidReason("");
    setVoidError(null);
    setVoidOpen(true);
  };

  const submitVoid = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!invoice || voiding) return;
    const reason = voidReason.trim();
    if (!reason) {
      setVoidError("Vui lòng nhập lý do hủy hóa đơn.");
      return;
    }

    setVoiding(true);
    setVoidError(null);
    setError(null);
    try {
      const response = await api.post(`/admin/invoices/${invoice.id}/void`, { reason });
      const saved = unwrapEntity<OrderInvoice>(response.data);
      setLocalInvoice((current) => {
        const base = current ?? providedInvoice;
        if (!base) return current;
        return {
          ...base,
          ...(saved ?? {}),
          status: saved?.status ?? "voided",
          void_reason: saved?.void_reason ?? reason,
        };
      });
      toast.success(unwrapMessage(response.data) || "Đã hủy hóa đơn.");
      setVoidOpen(false);
    } catch (voidFailure: unknown) {
      console.error("[order-invoice] void error", voidFailure);
      const message =
        getFieldError(voidFailure, "reason") ??
        getApiErrorMessage(voidFailure, "Không thể hủy hóa đơn.");
      setVoidError(message);
      toast.error(message);
    } finally {
      setVoiding(false);
    }
  };

  const voided = isInvoiceVoided(invoice?.status);

  return (
    <section
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)]"
      aria-labelledby={`order-invoice-title-${order.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4
          id={`order-invoice-title-${order.id}`}
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]"
        >
          <FileText className="h-3.5 w-3.5 text-[var(--app-primary)]" />
          Hóa đơn
        </h4>
        {invoice ? (
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
              voided
                ? "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]"
                : "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]"
            }`}
          >
            {invoiceStatusLabel(invoice.status)}
          </span>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs text-[var(--app-danger)]">
          {error}
        </p>
      ) : null}

      {!invoice ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-[var(--app-muted-foreground)]">
            {canCreate
              ? "Đơn hàng này chưa có hóa đơn. Số hóa đơn do hệ thống sinh theo cửa hàng."
              : "Đơn hàng này chưa có hóa đơn và tài khoản của bạn chưa có quyền xuất hóa đơn."}
          </p>
          {canCreate ? (
            <button
              type="button"
              onClick={() => void issueInvoice()}
              disabled={issuing}
              className={primaryButtonClass}
            >
              {issuing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
              {issuing ? "Đang xuất…" : "Xuất hóa đơn"}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
            <div>
              <span className="text-[var(--app-muted-foreground)]">Số hóa đơn: </span>
              <span className="font-semibold">{invoice.invoice_number || `#${invoice.id}`}</span>
            </div>
            {invoice.kind ? (
              <div>
                <span className="text-[var(--app-muted-foreground)]">Loại: </span>
                <span className="font-semibold">
                  {invoice.kind === "receipt"
                    ? "Biên nhận"
                    : invoice.kind === "slip"
                      ? "Phiếu bán hàng"
                      : invoice.kind}
                </span>
              </div>
            ) : null}
            {invoice.total_amount != null ? (
              <div>
                <span className="text-[var(--app-muted-foreground)]">Tổng tiền: </span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(invoice.total_amount)}
                </span>
              </div>
            ) : null}
            {invoice.sandbox ? (
              <div>
                <span className="inline-flex rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]">
                  Sandbox
                </span>
              </div>
            ) : null}
            {invoice.paid_amount != null ? (
              <div>
                <span className="text-[var(--app-muted-foreground)]">Đã thu: </span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(invoice.paid_amount)}
                </span>
              </div>
            ) : null}
            {invoice.outstanding_amount != null ? (
              <div>
                <span className="text-[var(--app-muted-foreground)]">Còn phải thu: </span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(invoice.outstanding_amount)}
                </span>
              </div>
            ) : null}
            {invoice.void_reason ? (
              <div className="text-[var(--app-danger)] sm:col-span-2">
                Lý do hủy: {invoice.void_reason}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            {canPrint ? (
              <>
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--app-muted-foreground)]">
                  Khổ giấy
                  <select
                    value={paper}
                    onChange={(event) => setPaper(event.target.value as PaperFormat)}
                    className="min-h-10 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
                  >
                    <option value="A4">A4</option>
                    <option value="K80">K80</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => void fetchInvoiceFile("print")}
                  disabled={blobBusy !== null}
                  className={buttonClass}
                >
                  {blobBusy === "print" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Printer className="h-3.5 w-3.5" />
                  )}
                  {blobBusy === "print" ? "Đang mở…" : "Xem / in"}
                </button>
                <button
                  type="button"
                  onClick={() => void fetchInvoiceFile("pdf")}
                  disabled={blobBusy !== null}
                  className={buttonClass}
                >
                  {blobBusy === "pdf" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {blobBusy === "pdf" ? "Đang tải…" : "Tải PDF"}
                </button>
              </>
            ) : null}

            {canVoid && !voided ? (
              <button type="button" onClick={openVoidDialog} className={dangerButtonClass}>
                <Ban className="h-3.5 w-3.5" />
                Hủy hóa đơn
              </button>
            ) : null}
          </div>
        </div>
      )}

      {voidOpen && invoice ? (
        <ModalOverlay
          onClose={() => {
            if (!voiding) setVoidOpen(false);
          }}
          className="z-[70] bg-[var(--app-overlay)] backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`void-invoice-title-${invoice.id}`}
            className="w-full max-w-md rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-5 text-[var(--app-popover-foreground)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h3
                id={`void-invoice-title-${invoice.id}`}
                className="text-base font-bold text-[var(--app-popover-foreground)]"
              >
                Hủy hóa đơn {invoice.invoice_number || `#${invoice.id}`}
              </h3>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => {
                  if (!voiding) setVoidOpen(false);
                }}
                className="rounded-lg p-1 text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
              Hóa đơn đã hủy vẫn giữ nguyên số và lịch sử. Vui lòng ghi rõ lý do.
            </p>

            <form onSubmit={submitVoid} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor={`void-invoice-reason-${invoice.id}`}
                  className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                >
                  Lý do hủy
                </label>
                <textarea
                  id={`void-invoice-reason-${invoice.id}`}
                  value={voidReason}
                  onChange={(event) => setVoidReason(event.target.value)}
                  rows={3}
                  maxLength={500}
                  disabled={voiding}
                  aria-invalid={voidError ? true : undefined}
                  className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                />
                {voidError ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                    {voidError}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] pt-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setVoidOpen(false)}
                  disabled={voiding}
                  className={buttonClass}
                >
                  Hủy bỏ
                </button>
                <button type="submit" disabled={voiding} className={dangerButtonClass}>
                  {voiding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {voiding ? "Đang hủy…" : "Xác nhận hủy hóa đơn"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      ) : null}
    </section>
  );
}
