"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  ErrorBlock,
  FieldError,
  Modal,
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { SupportSession, SupportTenantOption } from "./types";

export default function CreateSupportSessionDialog({
  tenantId,
  onTenantChange,
  tenants,
  tenantsLoading,
  tenantsError,
  tenantsFetching,
  onRetryTenants,
  onClose,
  onStarted,
}: {
  tenantId: string;
  onTenantChange: (tenantId: string) => void;
  tenants: SupportTenantOption[];
  tenantsLoading: boolean;
  tenantsError: unknown;
  tenantsFetching: boolean;
  onRetryTenants: () => void;
  onClose: () => void;
  onStarted: (session: SupportSession | null) => void;
}) {
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("30");
  const [formErrors, setFormErrors] = useState<{ tenantId?: string; reason?: string; duration?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submitCreate = async () => {
    if (saving) return;
    const errors: { tenantId?: string; reason?: string; duration?: string } = {};
    if (!tenantId) errors.tenantId = "Vui lòng chọn đúng một cửa hàng.";
    if (!reason.trim()) errors.reason = "Vui lòng nhập lý do truy cập hỗ trợ.";
    const minutes = Number(duration);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) {
      errors.duration = "Thời hạn từ 1 đến 240 phút.";
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setApiError(null);
    try {
      const response = await api.post(superadminEndpoint("support-access"), {
        tenant_id: tenantId,
        reason: reason.trim(),
        duration_minutes: minutes,
        read_only: true,
      });
      const created = (response.data as { data?: SupportSession } | undefined)?.data ?? null;
      onStarted(created);
      toast.success("Đã bắt đầu phiên truy cập hỗ trợ chỉ đọc.");
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      setFormErrors({
        tenantId: firstFieldError(fieldErrors, "tenant_id"),
        reason: firstFieldError(fieldErrors, "reason"),
        duration: firstFieldError(fieldErrors, "duration_minutes"),
      });
      const message = describeMutationError(error, "Bắt đầu truy cập hỗ trợ thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Bắt đầu truy cập hỗ trợ"
      description="Chỉ chọn một cửa hàng; phiên luôn ở chế độ chỉ đọc theo quyền support.access."
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="support-tenant" className={SA_LABEL}>Cửa hàng *</label>
          {tenantsError ? (
            <div className="mt-2">
              <ErrorBlock error={tenantsError} onRetry={onRetryTenants} retrying={tenantsFetching} />
            </div>
          ) : (
            <select
              id="support-tenant"
              value={tenantId}
              onChange={(event) => {
                onTenantChange(event.target.value);
                setFormErrors((prev) => ({ ...prev, tenantId: undefined }));
              }}
              disabled={tenantsLoading}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">{tenantsLoading ? "Đang tải cửa hàng…" : "-- Chọn cửa hàng --"}</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.domains?.[0]?.domain || tenant.id}
                </option>
              ))}
            </select>
          )}
          {tenants.length === 0 && !tenantsLoading && !tenantsError ? (
            <p className={cn("mt-1 text-xs", SA_MUTED)}>Chưa có cửa hàng nào để hỗ trợ.</p>
          ) : null}
          <FieldError id="support-tenant-error" message={formErrors.tenantId} />
        </div>
        <div>
          <label htmlFor="support-reason" className={SA_LABEL}>Lý do *</label>
          <textarea
            id="support-reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setFormErrors((prev) => ({ ...prev, reason: undefined }));
            }}
            rows={3}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
            placeholder="Ví dụ: hỗ trợ kiểm tra đơn #123 theo yêu cầu merchant"
          />
          <FieldError id="support-reason-error" message={formErrors.reason} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="support-duration" className={SA_LABEL}>Thời hạn</label>
            <select
              id="support-duration"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="15">15 phút</option>
              <option value="30">30 phút</option>
              <option value="60">60 phút</option>
              <option value="120">120 phút</option>
              <option value="240">240 phút (tối đa)</option>
            </select>
            <FieldError id="support-duration-error" message={formErrors.duration} />
          </div>
          <div>
            <label htmlFor="support-mode" className={SA_LABEL}>Chế độ</label>
            <input id="support-mode" value="Chỉ đọc (mặc định)" disabled readOnly className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
          </div>
        </div>
        <p className={cn("text-xs", SA_MUTED)}>
          Không thể đổi quyền, tài khoản ngân hàng hoặc bí mật trong phiên hỗ trợ. Hết hạn phiên sẽ tự mất truy cập.
        </p>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="button" onClick={() => void submitCreate()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
            {saving ? "Đang bắt đầu…" : "Bắt đầu hỗ trợ"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
