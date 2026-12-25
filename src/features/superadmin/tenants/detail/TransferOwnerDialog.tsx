"use client";

import { useRef, useState } from "react";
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

const STALE_PREVIEW_MESSAGE =
  "Thông tin tài khoản owner hiện tại đã thay đổi. Vui lòng xem trước lại tác động trước khi chuyển quyền quản trị.";

const STALE_REVISION_MESSAGE =
  "Lịch sử chuyển quyền quản trị đã thay đổi. Vui lòng xem trước lại tác động trước khi chuyển quyền quản trị cửa hàng.";

// A missing field is accepted only for an older backend that does not advertise
// this contract, so the frontend can be deployed first. The upgraded backend
// always requires a revision before an ownership change. Never coerce the ID
// to a JavaScript number, which can lose precision for large database IDs.
const previewOwnershipRevision = (preview: TransferPreview): string | undefined | null => {
  const revision = preview.confirmation?.ownership_revision;
  const requirements = preview.confirmation?.requires;
  if (requirements !== undefined && !Array.isArray(requirements)) return null;
  const required = requirements?.includes("expected_ownership_revision") === true;
  if (revision === undefined) return required ? null : undefined;
  return typeof revision === "string" && revision.trim() === revision && /^(?:0|[1-9][0-9]{0,19})$/.test(revision)
    ? revision
    : null;
};

const parsePositiveInt = (value: string | number | null | undefined): number | null => {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
};

const previewMatchesTarget = (
  preview: TransferPreview,
  tenantId: string | number,
  targetId: number,
): boolean => {
  if (preview.tenant?.id === undefined || preview.tenant?.id === null) return false;
  if (String(preview.tenant.id) !== String(tenantId)) return false;
  if (parsePositiveInt(preview.new_owner?.id) !== targetId) return false;
  return parsePositiveInt(preview.current_owner?.id) !== null && previewOwnershipRevision(preview) !== null;
};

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
  const previewRequestRef = useRef(0);

  const loadPreview = async () => {
    const targetId = parsePositiveInt(userId);
    if (targetId === null) {
      previewRequestRef.current += 1;
      setPreviewError("Vui lòng nhập ID tài khoản nhận quyền owner (số nguyên dương).");
      setPreview(null);
      setPreviewBusy(false);
      return;
    }
    const requestId = previewRequestRef.current + 1;
    previewRequestRef.current = requestId;
    setPreviewBusy(true);
    setPreviewError(null);
    setPreviewUnavailable(false);
    setPreview(null);
    setError(null);
    try {
      const response = await api.get(
        superadminEndpoint("tenants", String(tenantId)) + "/transfer-owner/preview",
        { params: { target_user_id: targetId } },
      );
      if (requestId !== previewRequestRef.current) return;
      const loaded = unwrapData<TransferPreview | null>(response.data) ?? null;
      if (!loaded) {
        setPreviewError("API không trả dữ liệu tác động.");
        return;
      }
      if (!previewMatchesTarget(loaded, tenantId, targetId)) {
        setPreviewError(
          "Dữ liệu xem trước không khớp cửa hàng hoặc tài khoản nhận quyền owner. Vui lòng xem trước lại tác động.",
        );
        return;
      }
      setPreview(loaded);
      const expectedEmail = loaded.confirmation?.target_email || loaded.new_owner?.email || "";
      if (expectedEmail) setEmail(expectedEmail);
    } catch (caught: unknown) {
      if (requestId !== previewRequestRef.current) return;
      if (isApiUnavailable(caught)) {
        setPreviewUnavailable(true);
        setPreviewError("API xem trước tác động chuyển quyền quản trị chưa sẵn sàng.");
      } else {
        const fieldErrors = getApiFieldErrors(caught);
        const targetError = firstFieldError(fieldErrors, "target_user_id");
        setPreviewError(
          targetError || describeMutationError(caught, "Không lấy được tác động chuyển quyền quản trị."),
        );
      }
    } finally {
      if (requestId === previewRequestRef.current) setPreviewBusy(false);
    }
  };

  const confirm = async () => {
    if (busy) return;
    if (!preview) {
      setError("Cần xem trước tác động trước khi chuyển quyền quản trị.");
      return;
    }
    const targetId = parsePositiveInt(userId);
    const expectedOwnerId = parsePositiveInt(preview.current_owner?.id);
    const ownershipRevision = previewOwnershipRevision(preview);
    if (
      targetId === null ||
      expectedOwnerId === null ||
      ownershipRevision === null ||
      !previewMatchesTarget(preview, tenantId, targetId)
    ) {
      setPreview(null);
      setError(
        "Thông tin xem trước không khớp cửa hàng hoặc tài khoản nhận quyền owner. Vui lòng xem trước lại tác động trước khi chuyển quyền quản trị.",
      );
      return;
    }
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do chuyển quyền quản trị.");
      return;
    }
    if (!email.trim()) {
      setError("Vui lòng nhập email xác nhận tài khoản nhận quyền owner.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post(superadminEndpoint("tenants", String(tenantId)) + "/transfer-owner", {
        target_user_id: targetId,
        expected_owner_id: expectedOwnerId,
        ...(ownershipRevision !== undefined ? { expected_ownership_revision: ownershipRevision } : {}),
        target_email: email.trim().toLowerCase(),
        reason: reason.trim(),
        confirm: true,
      });
      toast.success("Đã chuyển quyền quản trị cửa hàng.");
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const revisionError = firstFieldError(fieldErrors, "expected_ownership_revision");
      const staleFieldError =
        revisionError ||
        firstFieldError(fieldErrors, "expected_owner_id") ||
        firstFieldError(fieldErrors, "tenant") ||
        firstFieldError(fieldErrors, "target_user_id");
      if (staleFieldError) {
        setPreview(null);
        const message =
          firstFieldError(fieldErrors, "tenant") ||
          firstFieldError(fieldErrors, "target_user_id") ||
          (revisionError ? STALE_REVISION_MESSAGE : STALE_PREVIEW_MESSAGE);
        setError(message);
        toast.error(message);
        return;
      }
      const message =
        firstFieldError(fieldErrors, "target_email") ||
        firstFieldError(fieldErrors, "reason") ||
        describeMutationError(caught, "Chuyển quyền quản trị cửa hàng thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const previewTargetId = parsePositiveInt(userId);
  const previewIsCurrent =
    preview !== null &&
    previewTargetId !== null &&
    previewMatchesTarget(preview, tenantId, previewTargetId);

  return (
    <Modal
      title="Chuyển quyền quản trị cửa hàng"
      description={`Cửa hàng: ${displayName}. Xem trước tác động đến vai trò owner/admin và gói dịch vụ trước khi xác nhận.`}
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <Notice tone="warning" title="Phạm vi chuyển quyền">
          Thao tác chỉ thay đổi vai trò owner/admin và liên kết gói dịch vụ trong Tenantify. Không chuyển quyền sở hữu pháp lý của doanh nghiệp hoặc tài khoản ngân hàng. Xác minh danh tính/KYC và giấy tờ pháp lý nằm ngoài phạm vi prototype.
        </Notice>
        <div>
          <label htmlFor="transfer-user-id" className={SA_LABEL}>ID tài khoản nhận quyền owner *</label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="transfer-user-id"
              type="text"
              inputMode="numeric"
              value={userId}
              onChange={(event) => {
                previewRequestRef.current += 1;
                setUserId(event.target.value);
                setEmail("");
                setPreview(null);
                setPreviewBusy(false);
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
            Không thể xác nhận chuyển quyền quản trị khi chưa xem được tác động. Endpoint dự kiến:{" "}
            <code className="break-all">{superadminEndpoint("tenants", String(tenantId))}/transfer-owner/preview</code>
          </Notice>
        ) : null}

        {preview ? (
          <Panel title="Tác động dự kiến" className="bg-[var(--sa-panel-raised)]">
            <dl className="grid gap-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className={SA_MUTED}>Tài khoản owner hiện tại</dt>
                <dd>
                  {preview.current_owner?.email || preview.current_owner?.name || "—"}
                  {preview.current_owner?.role_after ? ` → ${preview.current_owner.role_after}` : ""}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className={SA_MUTED}>Tài khoản nhận quyền owner</dt>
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
          <label htmlFor="transfer-email" className={SA_LABEL}>Email xác nhận tài khoản nhận quyền owner *</label>
          <input
            id="transfer-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Phải khớp email tài khoản nhận quyền owner"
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
            disabled={busy || !previewIsCurrent}
            className={cn(SA_BTN, SA_FOCUS)}
            title={!previewIsCurrent ? "Cần xem trước tác động trước khi xác nhận" : undefined}
          >
            {busy ? "Đang chuyển…" : "Xác nhận chuyển quyền"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
