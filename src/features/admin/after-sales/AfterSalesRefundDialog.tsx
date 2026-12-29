"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import AdminFormDialog from "@/components/admin/AdminFormDialog";
import { getApiErrorMessage } from "@/components/admin/paymentOperations";
import { formatMoney } from "@/lib/format";
import {
  accountHolder,
  approvedAmountDong,
  bankName,
  fullAccountNumber,
  hasAllowedAction,
  maskAccountNumber,
  requestCode,
  transferContent,
} from "./after-sales-utils";
import {
  confirmAfterSalesRefund,
  reconcileAfterSalesRefundFailed,
  reconcileAfterSalesRefundSucceeded,
  reportAfterSalesRefundFailure,
  startAfterSalesRefund,
  uploadAfterSalesEvidence,
} from "./api";
import {
  AfterSalesStatusBadge,
  CopyField,
  afterSalesDangerButtonClass,
  afterSalesInputClass,
  afterSalesPrimaryButtonClass,
  afterSalesSecondaryButtonClass,
} from "./AfterSalesShared";
import { useAfterSalesDetail } from "./useAfterSalesDetail";
import AfterSalesRefundRecordActions from "./AfterSalesRefundRecordActions";
import type { AfterSalesRequestRow } from "./types";

export default function AfterSalesRefundDialog({
  tenantId,
  request,
  onClose,
  onChanged,
}: {
  tenantId: string;
  request: AfterSalesRequestRow;
  onClose: () => void;
  onChanged?: () => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const detailQuery = useAfterSalesDetail(tenantId, request.id);
  const [localRow, setLocalRow] = useState<AfterSalesRequestRow | null>(null);
  const row = localRow ?? detailQuery.data ?? request;
  const code = requestCode(row);
  const status = String(row.status ?? "").toLowerCase();
  const transferring = status === "transferring";
  const reconciliationRequired = Boolean(row.reconciliation_required);
  const amount = approvedAmountDong(row);
  const hasActionList = Array.isArray(row.allowed_actions);
  const canStartRefund =
    !hasActionList || hasAllowedAction(row, "start_refund");
  const canConfirmRefund = reconciliationRequired
    ? !hasActionList || hasAllowedAction(row, "reconcile_refund")
    : !hasActionList || hasAllowedAction(row, "confirm_refund");
  const canFailRefund = reconciliationRequired
    ? !hasActionList || hasAllowedAction(row, "reconcile_refund")
    : !hasActionList ||
      hasAllowedAction(row, "report_refund_failure") ||
      hasAllowedAction(row, "reconcile_refund");

  const [busy, setBusy] = useState<"start" | "confirm" | "fail" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [proofIsPdf, setProofIsPdf] = useState(false);
  const [failMode, setFailMode] = useState(false);
  const [failOutcome, setFailOutcome] = useState<"failed" | "unknown">("failed");
  const [failReason, setFailReason] = useState("");
  const [failConfirmed, setFailConfirmed] = useState(false);
  const proofInputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "after-sales"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
    ]);
    await onChanged?.();
  };

  const clearProof = () => {
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofFile(null);
    setProofPreview(null);
    setProofIsPdf(false);
    if (proofInputRef.current) proofInputRef.current.value = "";
  };

  const handleProof = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setFormError("Chứng từ phải là ảnh JPEG/PNG/WebP hoặc PDF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Chứng từ vượt quá dung lượng 5 MB.");
      return;
    }
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofFile(file);
    setProofIsPdf(file.type === "application/pdf");
    setProofPreview(URL.createObjectURL(file));
    setFormError(null);
  };

  const startRefund = async () => {
    if (busy) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Bắt đầu hoàn tiền ${formatMoney(amount)} cho ${code}? Tài khoản nhận tiền của khách sẽ bị khóa chỉnh sửa.`,
      )
    ) {
      return;
    }
    setBusy("start");
    setFormError(null);
    try {
      const saved = await startAfterSalesRefund(row.id, tenantId);
      setLocalRow(saved ?? { ...row, status: "transferring" });
      await refresh();
      toast.success("Đã bắt đầu hoàn tiền.");
    } catch (error: unknown) {
      console.error("[admin-after-sales] start refund failed", error);
      const message = getApiErrorMessage(error, "Không thể bắt đầu hoàn tiền.");
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const submitConfirm = async () => {
    if (busy) return;
    if (reference.trim() === "") {
      setFormError("Vui lòng nhập mã giao dịch ngân hàng.");
      return;
    }
    if (!proofFile) {
      setFormError("Vui lòng tải chứng từ chuyển khoản.");
      return;
    }
    if (!confirmed) {
      setFormError("Vui lòng xác nhận đã chuyển đúng số tiền.");
      return;
    }
    setBusy("confirm");
    setFormError(null);
    try {
      const evidenceId = await uploadAfterSalesEvidence(proofFile, tenantId);
      if (reconciliationRequired) {
        await reconcileAfterSalesRefundSucceeded(row.id, tenantId, {
          outcome: "succeeded",
          bank_transaction_code: reference.trim(),
          transfer_receipt_evidence_id: evidenceId,
          ...(note.trim() !== "" ? { note: note.trim() } : {}),
          confirmed: true,
        });
      } else {
        await confirmAfterSalesRefund(row.id, tenantId, {
          bank_transaction_code: reference.trim(),
          transfer_receipt_evidence_id: evidenceId,
          ...(note.trim() !== "" ? { note: note.trim() } : {}),
          confirmed: true,
        });
      }
      clearProof();
      await refresh();
      toast.success("Đã xác nhận hoàn tiền.");
      onClose();
    } catch (error: unknown) {
      console.error("[admin-after-sales] confirm refund failed", error);
      const message = getApiErrorMessage(
        error,
        "Không thể xác nhận hoàn tiền.",
      );
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const submitFail = async () => {
    if (busy) return;
    if (failReason.trim() === "") {
      setFormError("Vui lòng nhập lý do.");
      return;
    }
    if (reconciliationRequired) {
      setBusy("fail");
      setFormError(null);
      try {
        await reconcileAfterSalesRefundFailed(row.id, tenantId, {
          outcome: "failed",
          reason: failReason.trim(),
        });
        setLocalRow({
          ...row,
          status: "waiting_refund",
          reconciliation_required: false,
          reconciliation_note: null,
        });
        setFailMode(false);
        setFailReason("");
        await refresh();
        toast.success("Đã đối soát: chưa chuyển thành công.");
      } catch (error: unknown) {
        console.error("[admin-after-sales] reconcile fail failed", error);
        const message = getApiErrorMessage(
          error,
          "Không thể ghi nhận kết quả đối soát.",
        );
        setFormError(message);
        toast.error(message);
      } finally {
        setBusy(null);
      }
      return;
    }
    if (!failConfirmed) {
      setFormError("Vui lòng xác nhận thông tin chuyển khoản.");
      return;
    }
    setBusy("fail");
    setFormError(null);
    try {
      const saved = await reportAfterSalesRefundFailure(row.id, tenantId, {
        outcome: failOutcome,
        reason: failReason.trim(),
        confirmed: true,
      });
      if (failOutcome === "unknown") {
        setLocalRow(
          saved ?? {
            ...row,
            reconciliation_required: true,
            reconciliation_note: failReason.trim(),
          },
        );
        toast.success("Đã đánh dấu cần đối soát giao dịch.");
      } else {
        setLocalRow(saved ?? { ...row, status: "waiting_refund" });
        toast.success("Đã đưa yêu cầu về Chờ hoàn tiền.");
      }
      setFailMode(false);
      setFailReason("");
      setFailConfirmed(false);
      await refresh();
    } catch (error: unknown) {
      console.error("[admin-after-sales] fail refund failed", error);
      const message = getApiErrorMessage(
        error,
        "Không thể ghi nhận kết quả chuyển khoản.",
      );
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const instructions = row.transfer_instructions;

  return (
    <AdminFormDialog
      titleId="after-sales-refund-title"
      title={`Hoàn tiền ${code}`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <AfterSalesStatusBadge status={row.status} />
          <span>{formatMoney(amount)}</span>
        </span>
      }
      onClose={() => {
        if (busy) return;
        clearProof();
        onClose();
      }}
      busy={busy !== null}
      panelClassName="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <div className="mt-4 space-y-4">
        {detailQuery.isLoading ? (
          <p
            role="status"
            className="flex items-center gap-2 text-xs text-[var(--app-muted-foreground)]"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Đang tải thông tin hoàn tiền…
          </p>
        ) : null}

        {reconciliationRequired ? (
          <div
            role="status"
            className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs text-[var(--app-danger)]"
          >
            <p className="font-semibold">Cần đối soát giao dịch hoàn tiền</p>
            {row.reconciliation_note ? (
              <p className="mt-1 break-words">{row.reconciliation_note}</p>
            ) : null}
            <p className="mt-1">
              Kiểm tra sao kê ngân hàng trước khi xác nhận đã chuyển thành công
              hoặc đưa yêu cầu về Chờ hoàn tiền.
            </p>
          </div>
        ) : null}

        {row.refund ? (
          <div className="rounded-lg border border-[var(--app-border)] p-3 text-xs">
            <AfterSalesRefundRecordActions row={row} tenantId={tenantId}
              authoritative={detailQuery.data === row && !detailQuery.isFetching && !detailQuery.isError}
              busy={busy !== null} onChanged={refresh} />
            {row.conversion?.status === "accepted" ? (
              <p className="mt-2 text-[var(--app-muted-foreground)]">
                Số tiền hoàn đã được chốt khi khách đồng ý chuyển hình thức.
              </p>
            ) : null}
          </div>
        ) : null}
        {!transferring ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-xs">
              <p className="font-semibold text-[var(--app-card-foreground)]">
                Bước 1. Kiểm tra thông tin
              </p>
              <dl className="mt-2 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-muted-foreground)]">
                    Số tiền được duyệt
                  </dt>
                  <dd className="font-bold tabular-nums text-[var(--app-card-foreground)]">
                    {formatMoney(amount)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-muted-foreground)]">
                    Ngân hàng
                  </dt>
                  <dd className="text-[var(--app-card-foreground)]">
                    {bankName(row)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-muted-foreground)]">
                    Số tài khoản
                  </dt>
                  <dd className="font-mono text-[var(--app-card-foreground)]">
                    {row.bank_account?.account_number
                      ? maskAccountNumber(row.bank_account)
                      : maskAccountNumber(
                          row.bank_account,
                          instructions?.account_number,
                        )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-muted-foreground)]">
                    Tên chủ tài khoản
                  </dt>
                  <dd className="text-[var(--app-card-foreground)]">
                    {accountHolder(row)}
                  </dd>
                </div>
              </dl>
            </div>

            {formError ? (
              <p role="alert" className="text-xs text-[var(--app-danger)]">
                {formError}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={busy !== null}
                className={afterSalesSecondaryButtonClass}
              >
                Hủy
              </button>
              {canStartRefund ? (
                <button
                  type="button"
                  onClick={() => void startRefund()}
                  disabled={busy !== null}
                  className={afterSalesPrimaryButtonClass}
                >
                  {busy === "start" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  Bắt đầu hoàn tiền
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--app-card-foreground)]">
                Bước 2. Chuyển khoản thủ công
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <CopyField
                  label="Ngân hàng"
                  value={instructions?.bank_name || bankName(row)}
                />
                <CopyField
                  label="Số tài khoản"
                  value={instructions?.account_number || fullAccountNumber(row)}
                />
                <CopyField
                  label="Chủ tài khoản"
                  value={instructions?.account_holder || accountHolder(row)}
                />
                <CopyField
                  label="Số tiền"
                  value={formatMoney(
                    instructions?.amount_dong ?? amount,
                  )}
                  strong
                />
                <div className="sm:col-span-2">
                  <CopyField
                    label="Nội dung"
                    value={
                      instructions?.transfer_content || transferContent(row)
                    }
                    strong
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-[var(--app-muted-foreground)]">
                Sao chép thông tin và chuyển khoản bằng ứng dụng ngân hàng của
                bạn. Không tạo VietQR và không chi tiền tự động.
              </p>
            </div>

            <div className="space-y-3 border-t border-[var(--app-border)] pt-3">
              <p className="text-xs font-semibold text-[var(--app-card-foreground)]">
                Bước 3. {reconciliationRequired ? "Xác nhận kết quả đối soát" : "Xác nhận hoàn tiền"}
              </p>
              <div>
                <label
                  htmlFor="after-sales-refund-code"
                  className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
                >
                  Mã giao dịch
                </label>
                <input
                  id="after-sales-refund-code"
                  type="text"
                  value={reference}
                  onChange={(event) => {
                    setReference(event.target.value);
                    setFormError(null);
                  }}
                  disabled={busy !== null}
                  placeholder="Nhập mã giao dịch ngân hàng"
                  className={afterSalesInputClass}
                />
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold text-[var(--app-card-foreground)]">
                  Chứng từ chuyển khoản
                </p>
                <button
                  type="button"
                  onClick={() => proofInputRef.current?.click()}
                  disabled={busy !== null}
                  className={afterSalesSecondaryButtonClass}
                >
                  <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                  {proofFile ? "Đổi chứng từ" : "+ Tải chứng từ"}
                </button>
                <input
                  ref={proofInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  disabled={busy !== null}
                  onChange={(event) => handleProof(event.target.files)}
                />
                {proofPreview ? (
                  <div className="relative mt-2 inline-block h-20 w-20 overflow-hidden rounded-lg border border-[var(--app-border)]">
                    {proofIsPdf ? (
                      <div className="flex h-full w-full items-center justify-center bg-[var(--app-muted)] text-[10px] text-[var(--app-card-foreground)]">
                        PDF
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={proofPreview}
                        alt="Chứng từ chuyển khoản"
                        className="h-full w-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      aria-label="Bỏ chứng từ"
                      onClick={clearProof}
                      disabled={busy !== null}
                      className="absolute right-1 top-1 rounded bg-[var(--app-card)] p-0.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="after-sales-refund-note"
                  className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
                >
                  Ghi chú
                </label>
                <textarea
                  id="after-sales-refund-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={2}
                  disabled={busy !== null}
                  placeholder="Nhập ghi chú nếu có"
                  className={afterSalesInputClass}
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-[var(--app-card-foreground)]">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => {
                    setConfirmed(event.target.checked);
                    setFormError(null);
                  }}
                  disabled={busy !== null}
                  className="mt-0.5 h-4 w-4 accent-[var(--app-primary)]"
                />
                Tôi xác nhận đã chuyển đúng số tiền đến tài khoản nhận tiền của
                khách hàng.
              </label>

              {formError ? (
                <p role="alert" className="text-xs text-[var(--app-danger)]">
                  {formError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {canFailRefund ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFailMode((current) => !current);
                      setFormError(null);
                    }}
                    disabled={busy !== null}
                    className={afterSalesDangerButtonClass}
                  >
                    {reconciliationRequired
                      ? "Đối soát: chưa chuyển thành công"
                      : "Chuyển khoản thất bại"}
                  </button>
                ) : null}
                {canConfirmRefund ? (
                  <button
                    type="button"
                    onClick={() => void submitConfirm()}
                    disabled={busy !== null}
                    className={afterSalesPrimaryButtonClass}
                  >
                    {busy === "confirm" ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    Xác nhận đã hoàn tiền
                  </button>
                ) : null}
              </div>

              {failMode && canFailRefund ? (
                <div className="space-y-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3">
                  {!reconciliationRequired ? (
                    <fieldset className="space-y-1.5">
                      <legend className="text-xs font-semibold text-[var(--app-danger)]">
                        Kết quả chuyển khoản
                      </legend>
                      <label className="flex items-center gap-2 text-xs text-[var(--app-card-foreground)]">
                        <input
                          type="radio"
                          name="after-sales-fail-outcome"
                          value="failed"
                          checked={failOutcome === "failed"}
                          onChange={() => setFailOutcome("failed")}
                          disabled={busy !== null}
                          className="accent-[var(--app-primary)]"
                        />
                        Đã xác nhận chuyển khoản thất bại (về Chờ hoàn tiền)
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[var(--app-card-foreground)]">
                        <input
                          type="radio"
                          name="after-sales-fail-outcome"
                          value="unknown"
                          checked={failOutcome === "unknown"}
                          onChange={() => setFailOutcome("unknown")}
                          disabled={busy !== null}
                          className="accent-[var(--app-primary)]"
                        />
                        Chưa xác định được kết quả (cần đối soát)
                      </label>
                    </fieldset>
                  ) : null}
                  <label
                    htmlFor="after-sales-refund-fail-reason"
                    className="block text-xs font-semibold text-[var(--app-danger)]"
                  >
                    Lý do
                  </label>
                  <textarea
                    id="after-sales-refund-fail-reason"
                    value={failReason}
                    onChange={(event) => {
                      setFailReason(event.target.value);
                      setFormError(null);
                    }}
                    rows={2}
                    disabled={busy !== null}
                    className={afterSalesInputClass}
                  />
                  {!reconciliationRequired ? (
                    <label className="flex items-start gap-2 text-xs text-[var(--app-card-foreground)]">
                      <input
                        type="checkbox"
                        checked={failConfirmed}
                        onChange={(event) => {
                          setFailConfirmed(event.target.checked);
                          setFormError(null);
                        }}
                        disabled={busy !== null}
                        className="mt-0.5 h-4 w-4 accent-[var(--app-primary)]"
                      />
                      Tôi xác nhận thông tin chuyển khoản trên là đúng.
                    </label>
                  ) : null}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void submitFail()}
                      disabled={busy !== null}
                      className={afterSalesDangerButtonClass}
                    >
                      {busy === "fail" ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : null}
                      {reconciliationRequired
                        ? "Xác nhận chưa chuyển thành công"
                        : failOutcome === "unknown"
                          ? "Ghi nhận cần đối soát"
                          : "Xác nhận chuyển khoản thất bại"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </AdminFormDialog>
  );
}
