"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import AdminFormDialog from "@/components/admin/AdminFormDialog";
import { getApiErrorMessage } from "@/components/admin/paymentOperations";
import { formatMoney } from "@/lib/format";
import {
  AFTER_SALES_TYPE_LABELS,
  afterSalesTypeLabel,
  approvedAmountDong,
  canDecideRequest,
  isExchangeType,
  maskAccountNumber,
  reasonLabel,
  refundType,
  requestCode,
  requestedAmountDong,
} from "./after-sales-utils";
import { decideAfterSalesRequest } from "./api";
import {
  AfterSalesEvidenceGallery,
  AfterSalesItemsTable,
  AfterSalesStatusBadge,
  AfterSalesTimeline,
  afterSalesDangerButtonClass,
  afterSalesInputClass,
  afterSalesPrimaryButtonClass,
  afterSalesSecondaryButtonClass,
} from "./AfterSalesShared";
import { useAfterSalesDetail } from "./useAfterSalesDetail";
import AfterSalesRefundRecordActions from "./AfterSalesRefundRecordActions";
import type { AfterSalesRequestRow } from "./types";

export default function AfterSalesReviewDialog({
  tenantId,
  request,
  canProcess,
  isOwner,
  onClose,
  onChanged,
}: {
  tenantId: string;
  request: AfterSalesRequestRow;
  canProcess: boolean;
  isOwner: boolean;
  onClose: () => void;
  onChanged?: () => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const detailQuery = useAfterSalesDetail(tenantId, request.id);
  const row = detailQuery.data ?? request;
  const [rejectReason, setRejectReason] = useState("");
  const [rejectMode, setRejectMode] = useState(false);
  const [busy, setBusy] = useState<"accept" | "reject" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [returnAddressMissing, setReturnAddressMissing] = useState(false);

  const pending = String(row.status ?? "").toLowerCase() === "pending";
  const canDecide = pending && canDecideRequest(row, { canProcess, isOwner });
  const isRefund = refundType(row.type);
  const code = requestCode(row);
  const requested = requestedAmountDong(row);
  const approved = approvedAmountDong(row);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "after-sales"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
    ]);
    await onChanged?.();
  };

  const decide = async (decision: "accept" | "reject") => {
    if (busy) return;
    if (decision === "reject" && rejectReason.trim() === "") {
      setRejectMode(true);
      setFormError("Vui lòng nhập lý do từ chối.");
      return;
    }
    setBusy(decision);
    setFormError(null);
    setReturnAddressMissing(false);
    try {
      await decideAfterSalesRequest(
        row.id,
        decision,
        tenantId,
        decision === "reject" ? rejectReason.trim() : undefined,
      );
      await refresh();
      toast.success(
        decision === "accept"
          ? "Đã chấp nhận yêu cầu."
          : "Đã từ chối yêu cầu.",
      );
      onClose();
    } catch (error: unknown) {
      console.error("[admin-after-sales] decision failed", error);
      const message = getApiErrorMessage(
        error,
        decision === "accept"
          ? "Không thể chấp nhận yêu cầu."
          : "Không thể từ chối yêu cầu.",
      );
      setFormError(message);
      setReturnAddressMissing((error as { response?: { data?: { code?: string } } })?.response?.data?.code === "return_address_missing");
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminFormDialog
      titleId="after-sales-review-title"
      title={`Yêu cầu ${code}`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <AfterSalesStatusBadge status={row.status} />
          <span>{afterSalesTypeLabel(row.type)}</span>
        </span>
      }
      onClose={onClose}
      busy={busy !== null}
      initialFocus="dialog"
      panelClassName="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <div className="mt-4 space-y-4">
        {detailQuery.isLoading ? (
          <p
            role="status"
            className="flex items-center gap-2 text-xs text-[var(--app-muted-foreground)]"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Đang tải chi tiết yêu cầu…
          </p>
        ) : null}

        <div className="grid gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-xs sm:grid-cols-2">
          <div>
            <p className="font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
              Đơn hàng
            </p>
            <p className="mt-0.5 font-semibold text-[var(--app-card-foreground)]">
              <OrderNumberLink orderId={row.order_id} orderNumber={row.order_number} />
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
              Khách hàng
            </p>
            <p className="mt-0.5 font-semibold text-[var(--app-card-foreground)]">
              {row.customer_name || "—"}
            </p>
            {row.customer_phone ? (
              <p className="text-[var(--app-muted-foreground)]">
                {row.customer_phone}
              </p>
            ) : null}
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
              Hình thức
            </p>
            <p className="mt-0.5 text-[var(--app-card-foreground)]">
              {AFTER_SALES_TYPE_LABELS[String(row.type ?? "").toLowerCase()] ??
                afterSalesTypeLabel(row.type)}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
              Lý do
            </p>
            <p className="mt-0.5 break-words text-[var(--app-card-foreground)]">
              {reasonLabel(row)}
            </p>
          </div>
        </div>

        <AfterSalesItemsTable
          items={row.items}
          showReplacement={isExchangeType(row.type)}
          showReceived
        />

        {isRefund ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--app-muted-foreground)]">
                Giá trị sản phẩm đã chọn
              </span>
              <span className="font-medium text-[var(--app-card-foreground)]">
                {formatMoney(Number(row.selected_paid_total_dong ?? 0))}
              </span>
            </div>
            <div className="mt-1.5 flex justify-between gap-2">
              <span className="font-semibold text-[var(--app-card-foreground)]">
                Số tiền khách yêu cầu
              </span>
              <span className="font-bold tabular-nums text-[var(--app-primary)]">
                {formatMoney(requested)}
              </span>
            </div>
            {approved > 0 ? (
              <div className="mt-1.5 flex justify-between gap-2">
                <span className="font-semibold text-[var(--app-card-foreground)]">
                  Số tiền được duyệt
                </span>
                <span className="font-bold tabular-nums text-[var(--app-card-foreground)]">
                  {formatMoney(approved)}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {row.bank_account && isRefund ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Tài khoản nhận tiền
            </p>
            <p className="mt-1 text-[var(--app-muted-foreground)]">
              {row.bank_account.bank_name || "—"} ·{" "}
              {maskAccountNumber(row.bank_account)} ·{" "}
              {row.bank_account.account_holder || "—"}
            </p>
          </div>
        ) : null}

        <AfterSalesEvidenceGallery evidence={row.evidence} tenantId={tenantId} />

        {row.return_address || row.return_carrier || row.return_tracking_number ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs text-[var(--app-muted-foreground)]">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Thông tin trả hàng
            </p>
            {row.return_address?.address ? (
              <p className="mt-1 break-words">
                Địa chỉ trả hàng: {row.return_address.address}
              </p>
            ) : null}
            {row.return_carrier ? (
              <p>Đơn vị vận chuyển: {row.return_carrier}</p>
            ) : null}
            {row.return_tracking_number ? (
              <p>Mã vận đơn: {row.return_tracking_number}</p>
            ) : null}
          </div>
        ) : null}

        {(row.replacement_carrier ||
          row.replacement_tracking_number ||
          row.exchange_order) ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs text-[var(--app-muted-foreground)]">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Thông tin gửi hàng thay thế
            </p>
            {row.exchange_order?.exchange_number ? (
              <p className="mt-1">
                Đơn đổi: {row.exchange_order.exchange_number}
              </p>
            ) : null}
            {row.replacement_carrier ? (
              <p>Đơn vị vận chuyển: {row.replacement_carrier}</p>
            ) : null}
            {row.replacement_tracking_number ? (
              <p>Mã vận đơn: {row.replacement_tracking_number}</p>
            ) : null}
          </div>
        ) : null}

        {row.refund ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Phiếu hoàn tiền
            </p>
            <p className="mt-1 text-[var(--app-muted-foreground)]">
              {formatMoney(Number(row.refund.amount_dong ?? 0))} ·{" "}
              {row.refund.status === "confirmed"
                ? "Đã hoàn tiền"
                : row.refund.status === "approved"
                  ? "Đã duyệt"
                  : row.refund.status === "rejected"
                    ? "Đã từ chối"
                    : "Chờ duyệt"}
            </p>
            <AfterSalesRefundRecordActions row={row} tenantId={tenantId}
              authoritative={detailQuery.data === row && !detailQuery.isFetching && !detailQuery.isError}
              busy={busy !== null} onChanged={refresh} />
            {row.conversion?.status === "accepted" ? (
              <p className="mt-2 text-[var(--app-muted-foreground)]">
                Số tiền hoàn đã được chốt khi khách đồng ý chuyển hình thức.
              </p>
            ) : null}
            {row.refund.reference ? (
              <p className="mt-1 text-[var(--app-muted-foreground)]">
                Mã giao dịch: {row.refund.reference}
              </p>
            ) : null}
            {row.refund.proof_note ? (
              <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
                Ghi chú: {row.refund.proof_note}
              </p>
            ) : null}
          </div>
        ) : null}

        {row.conversion ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Đề nghị chuyển hình thức
            </p>
            <p className="mt-1 text-[var(--app-muted-foreground)]">
              {formatMoney(Number(row.conversion.proposed_amount_dong ?? 0))} ·{" "}
              {row.conversion.status === "pending"
                ? "Chờ khách phản hồi"
                : row.conversion.status === "accepted"
                  ? "Khách đã đồng ý"
                  : "Khách từ chối"}
            </p>
            {row.conversion.note ? (
              <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
                {row.conversion.note}
              </p>
            ) : null}
          </div>
        ) : null}

        {row.reconciliation_required ? (
          <div className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs text-[var(--app-danger)]">
            <p className="font-semibold">Cần đối soát giao dịch hoàn tiền</p>
            {row.reconciliation_note ? (
              <p className="mt-1 break-words">{row.reconciliation_note}</p>
            ) : null}
          </div>
        ) : null}

        {row.inspection_note ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Ghi chú kiểm hàng
            </p>
            <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
              {row.inspection_note}
            </p>
          </div>
        ) : null}

        {row.decision_note || row.rejection_reason ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            {row.decision_note ? (
              <p className="break-words text-[var(--app-muted-foreground)]">
                Ghi chú quyết định: {row.decision_note}
              </p>
            ) : null}
            {row.rejection_reason ? (
              <p className="break-words text-[var(--app-danger)]">
                Lý do từ chối: {row.rejection_reason}
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[var(--app-card-foreground)]">
            Lịch sử xử lý
          </p>
          <AfterSalesTimeline timeline={row.timeline} history={row.history} />
        </div>

        {canDecide ? (
          <div className="space-y-2 border-t border-[var(--app-border)] pt-3">
            <label
              htmlFor="after-sales-reject-reason"
              className="block text-xs font-semibold text-[var(--app-card-foreground)]"
            >
              Lý do từ chối (bắt buộc khi từ chối)
            </label>
            <textarea
              id="after-sales-reject-reason"
              value={rejectReason}
              onChange={(event) => {
                setRejectReason(event.target.value);
                setFormError(null);
                setReturnAddressMissing(false);
              }}
              rows={2}
              disabled={busy !== null}
              aria-invalid={
                rejectMode && rejectReason.trim() === "" ? true : undefined
              }
              className={afterSalesInputClass}
            />
            {formError ? (
              <p role="alert" className="text-xs text-[var(--app-danger)]">
                {formError}
                {returnAddressMissing && (
                  <>
                    {" "}<Link href="/admin/locations" target="_blank" rel="noopener noreferrer" className="font-medium underline">Mở kho hàng</Link>
                    {" "}hoặc liên hệ chủ cửa hàng để cập nhật địa chỉ.
                  </>
                )}
              </p>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={busy !== null}
                className={afterSalesSecondaryButtonClass}
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectMode(true);
                  void decide("reject");
                }}
                disabled={busy !== null}
                className={afterSalesDangerButtonClass}
              >
                {busy === "reject" ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Từ chối
              </button>
              <button
                type="button"
                onClick={() => void decide("accept")}
                disabled={busy !== null}
                className={afterSalesPrimaryButtonClass}
              >
                {busy === "accept" ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Chấp nhận
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end border-t border-[var(--app-border)] pt-3">
            <button
              type="button"
              onClick={onClose}
              className={afterSalesSecondaryButtonClass}
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </AdminFormDialog>
  );
}
