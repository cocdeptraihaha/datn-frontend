"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  FieldError,
  Modal,
  Notice,
  Panel,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { describeTransferImpact, type TransferPreview } from "./types";

export default function TransferOwnerDialog({
  tenantId,
  displayName,
  onClose,
  onDone,
}: {
  tenantId: string | number;
  displayName: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<TransferPreview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPreview = async () => {
    const targetId = userId.trim();
    if (!/^[1-9]\d*$/.test(targetId)) {
      setPreviewError("Vui lòng nhập ID tài khoản chủ sở hữu mới (số nguyên dương).");
      setPreview(null);
      return;
    }
    setPreviewBusy(true);
    setPreviewError(null);
    setPreviewUnavailable(false);
    setPreview(null);
    try {
      const response = await api.get(
        superadminEndpoint("tenants", String(tenantId)) + "/transfer-owner/preview",
        { params: { target_user_id: Number(targetId) } },
      );
      const loaded = unwrapData<TransferPreview | null>(response.data) ?? null;
      if (!loaded) {
        setPreviewError("API không trả dữ liệu tác động.");
        return;
      }
      setPreview(loaded);
      const expectedEmail = loaded.confirmation?.target_email || loaded.new_owner?.email || "";
      if (expectedEmail) setEmail(expectedEmail);
    } catch (caught: unknown) {
      if (isApiUnavailable(caught)) {
        setPreviewUnavailable(true);
        setPreviewError("API xem trước tác động chuyển chủ sở hữu chưa sẵn sàng.");
      } else {
        const fieldErrors = getApiFieldErrors(caught);
        const targetError = firstFieldError(fieldErrors, "target_user_id");
        setPreviewError(
          targetError || describeMutationError(caught, "Không lấy được tác động chuyển chủ sở hữu."),
        );
      }
    } finally {
      setPreviewBusy(false);
    }
  };

  const confirm = async () => {
    if (busy) return;
    if (!preview) {
      setError("Cần xem trước tác động trước khi chuyển chủ sở hữu.");
      return;
    }
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do chuyển chủ sở hữu.");
      return;
    }
    if (!email.trim()) {
      setError("Vui lòng nhập email xác nhận chủ sở hữu mới.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post(superadminEndpoint("tenants", String(tenantId)) + "/transfer-owner", {
        target_user_id: Number(userId.trim()),
        target_email: email.trim().toLowerCase(),
        reason: reason.trim(),
        confirm: true,
      });
      toast.success("Đã chuyển chủ sở hữu cửa hàng.");
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "target_email") ||
        firstFieldError(fieldErrors, "target_user_id") ||
        firstFieldError(fieldErrors, "reason") ||
        describeMutationError(caught, "Chuyển chủ sở hữu thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Chuyển chủ sở hữu cửa hàng"
      description={`Cửa hàng: ${displayName}. Xem trước tác động đến quyền và gói trước khi xác nhận.`}
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="transfer-user-id" className={SA_LABEL}>ID tài khoản chủ sở hữu mới *</label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="transfer-user-id"
              type="text"
              inputMode="numeric"
              value={userId}
              onChange={(event) => {
                setUserId(event.target.value);
                setPreview(null);
                setPreviewError(null);
              }}
              placeholder="Ví dụ: 25"
              className={cn(SA_INPUT, SA_FOCUS)}
            />
            <button
              type="button"
              onClick={() => void loadPreview()}
              disabled={previewBusy}
              className={cn(SA_BTN_SECONDARY, "shrink-0", SA_FOCUS)}
            >
              {previewBusy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
              Xem trước tác động
            </button>
          </div>
          {previewError ? (
            <div className="mt-2">
              <FieldError id="transfer-preview-error" message={previewError} />
            </div>
          ) : null}
        </div>

        {previewUnavailable ? (
          <Notice tone="warning" title="API xem trước chưa sẵn sàng">
            Không thể xác nhận chuyển chủ sở hữu khi chưa xem được tác động. Endpoint dự kiến:{" "}
            <code className="break-all">{superadminEndpoint("tenants", String(tenantId))}/transfer-owner/preview</code>
          </Notice>
        ) : null}

        {preview ? (
          <Panel title="Tác động dự kiến" className="bg-[var(--sa-panel-raised)]">
            <dl className="grid gap-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className={SA_MUTED}>Chủ hiện tại</dt>
                <dd>
                  {preview.current_owner?.email || preview.current_owner?.name || "—"}
                  {preview.current_owner?.role_after ? ` → ${preview.current_owner.role_after}` : ""}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className={SA_MUTED}>Chủ mới</dt>
                <dd>
                  {preview.new_owner?.email || preview.new_owner?.name || email}
                  {preview.new_owner?.role_after
                    ? ` (${preview.new_owner.role_before || "none"} → ${preview.new_owner.role_after})`
                    : ""}
                </dd>
              </div>
            </dl>
            {describeTransferImpact(preview).length > 0 ? (
              <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[var(--sa-muted)]">
                {describeTransferImpact(preview).map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            ) : null}
            {preview.warnings?.length ? (
              <div className="mt-3">
                <Notice tone="warning" title="Lưu ý">
                  <ul className="list-disc space-y-1 pl-4">
                    {preview.warnings.map((warning, index) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                </Notice>
              </div>
            ) : null}
          </Panel>
        ) : null}

        <div>
          <label htmlFor="transfer-email" className={SA_LABEL}>Email xác nhận chủ sở hữu mới *</label>
          <input
            id="transfer-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Phải khớp email tài khoản chủ mới"
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
        </div>
        <div>
          <label htmlFor="transfer-reason" className={SA_LABEL}>Lý do chuyển *</label>
          <textarea
            id="transfer-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
        </div>

        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy || !preview}
            className={cn(SA_BTN, SA_FOCUS)}
            title={!preview ? "Cần xem trước tác động trước khi xác nhận" : undefined}
          >
            {busy ? "Đang chuyển…" : "Xác nhận chuyển chủ"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
