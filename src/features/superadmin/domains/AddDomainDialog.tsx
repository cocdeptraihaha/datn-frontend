"use client";

import { useState } from "react";
import { Globe2 } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  FieldError,
  Modal,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { TenantOption } from "./types";

export default function AddDomainDialog({
  tenants,
  onClose,
  onDone,
}: {
  tenants: TenantOption[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [tenantId, setTenantId] = useState("");
  const [domainValue, setDomainValue] = useState("");
  const [errors, setErrors] = useState<{ tenantId?: string; domain?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submitAdd = async () => {
    if (busy) return;
    const nextErrors: { tenantId?: string; domain?: string } = {};
    if (!tenantId) nextErrors.tenantId = "Vui lòng chọn cửa hàng.";
    const domain = domainValue.trim().toLowerCase();
    if (!domain) nextErrors.domain = "Vui lòng nhập tên miền.";
    else if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
      nextErrors.domain = "Tên miền không hợp lệ (ví dụ shop.example.com).";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy(true);
    setApiError(null);
    try {
      await api.post(`${superadminEndpoint("tenants", tenantId)}/domains`, { domain });
      toast.success("Đã thêm tên miền ở trạng thái chờ xác minh DNS.");
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      setErrors({
        tenantId: firstFieldError(fieldErrors, "tenant_id"),
        domain: firstFieldError(fieldErrors, "domain"),
      });
      const message = describeMutationError(error, "Thêm tên miền thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Thêm tên miền custom"
      description="Tên miền custom cần xác minh bản ghi TXT _tenantify-verify.<domain> trước khi được thêm vào bảng định tuyến."
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="domain-tenant" className={SA_LABEL}>Cửa hàng *</label>
          <select
            id="domain-tenant"
            value={tenantId}
            onChange={(event) => setTenantId(event.target.value)}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="">-- Chọn cửa hàng --</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.id}
              </option>
            ))}
          </select>
          <FieldError id="domain-tenant-error" message={errors.tenantId} />
        </div>
        <div>
          <label htmlFor="domain-name" className={SA_LABEL}>Tên miền *</label>
          <input
            id="domain-name"
            value={domainValue}
            onChange={(event) => setDomainValue(event.target.value)}
            placeholder="shop.example.com"
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="domain-name-error" message={errors.domain} />
        </div>
        {apiError ? (
          <div role="alert" className="rounded-lg border border-[color:var(--sa-danger)] p-3 text-sm text-[var(--sa-danger)]">
            {apiError}
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="button" onClick={() => void submitAdd()} disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            <Globe2 className="h-4 w-4" aria-hidden="true" />
            {busy ? "Đang thêm…" : "Thêm tên miền"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
