"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { DomainAction } from "./types";

export default function DomainActionDialog({
  action,
  onClose,
  onDone,
}: {
  action: DomainAction;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { kind, domain } = action;
  const expectedName = domain.domain ? `_tenantify-verify.${domain.domain}` : "";

  const confirmAction = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "delete") {
        await api.delete(superadminEndpoint("domains", domain.id));
        toast.success("Đã xóa tên miền khỏi cửa hàng.");
      } else {
        const response = kind === "verify"
          ? await api.post(`${superadminEndpoint("domains", domain.id)}/verify`)
          : await api.post(`${superadminEndpoint("domains", domain.id)}/check-ssl`);
        if (kind === "verify") {
          const data = (response.data as { message?: string } | undefined)?.message;
          toast.success(data || "Đã kiểm tra xác minh DNS.");
        } else {
          toast.success("Đã kiểm tra chứng chỉ SSL.");
        }
      }
      onDone();
    } catch (caught: unknown) {
      if (kind === "verify" && getApiStatus(caught) === 409) {
        toast.warning(getApiErrorMessage(caught, "DNS chưa khớp bản ghi TXT; tên miền vẫn chờ xác minh."));
        onDone();
        return;
      }
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "domain") ||
        describeMutationError(caught, "Thao tác tên miền thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={kind === "verify" ? "Xác minh DNS" : kind === "check-ssl" ? "Kiểm tra chứng chỉ SSL" : "Xóa tên miền"}
      description={`Tên miền: ${domain.domain || domain.id}`}
      confirmLabel={kind === "verify" ? "Xác minh" : kind === "check-ssl" ? "Kiểm tra SSL" : "Xóa tên miền"}
      tone={kind === "delete" ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmAction()}
    >
      {kind === "verify" ? (
        <div className="space-y-2 text-sm">
          <p className={cn(SA_MUTED)}>
            Backend tra bản ghi TXT của tên miền; chỉ khi khớp token mới thêm vào bảng định tuyến.
          </p>
          <p className="break-all rounded-lg bg-[var(--sa-panel-raised)] p-3 font-mono text-xs">
            {expectedName} = {domain.verification_token || "—"}
          </p>
        </div>
      ) : kind === "check-ssl" ? (
        <p className={cn("text-sm", SA_MUTED)}>
          Kiểm tra chứng chỉ SSL hiện tại của tên miền. Lỗi SSL không xóa đường truy cập cũ.
        </p>
      ) : (
        <p className={cn("text-sm", SA_MUTED)}>
          Xóa tên miền custom khỏi cửa hàng và bảng định tuyến. Không thể xóa subdomain mặc định.
        </p>
      )}
    </ConfirmDialog>
  );
}
