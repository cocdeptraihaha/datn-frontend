"use client";

import { useRef, useState } from "react";
import { FileText } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import { DatePicker } from "@/components/ui/date-picker";
import { getVietnamDefaultDateRange, isValidIsoDate } from "@/lib/date-utils";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  FieldError,
  Modal,
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { InvoiceListRow, InvoicePlanOption } from "./types";

export default function CreateInvoiceDialog({
  initialTenantId,
  onClose,
  onDone,
}: {
  initialTenantId: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [tenantId, setTenantId] = useState(initialTenantId ?? "");
  const [planId, setPlanId] = useState("");
  const [amount, setAmount] = useState("");
  const [coupon, setCoupon] = useState("");
  const [initialRange] = useState(() => getVietnamDefaultDateRange());
  const [start, setStart] = useState(initialRange.from);
  const [end, setEnd] = useState(initialRange.to);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{
    tenant_id?: string;
    amount?: string;
    coupon_code?: string;
    billing_start?: string;
    billing_end?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const startInvalidRef = useRef(false);
  const endInvalidRef = useRef(false);

  const tenantsOptions = useSuperAdminList<InvoiceListRow>("tenants", { per_page: 100 });
  const plansOptions = useSuperAdminList<InvoicePlanOption>("plans", { extended: 1 });

  const submit = async () => {
    if (busy) return;
    const validation: typeof errors = {};
    if (!tenantId) validation.tenant_id = "Vui lòng chọn cửa hàng.";
    if (amount.trim() && (!Number.isFinite(Number(amount)) || Number(amount) < 0)) {
      validation.amount = "Số tiền phải là số không âm.";
    }
    if (start && !isValidIsoDate(start)) {
      validation.billing_start = "Ngày không hợp lệ.";
    }
    if (end && !isValidIsoDate(end)) {
      validation.billing_end = "Ngày không hợp lệ.";
    }
    if (start && end && end < start) {
      validation.billing_end = "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.";
    }
    setErrors(validation);
    if (startInvalidRef.current || endInvalidRef.current) return;
    if (Object.keys(validation).length > 0) return;
    setBusy(true);
    setApiError(null);
    try {
      await api.post(superadminEndpoint("invoices"), {
        tenant_id: tenantId,
        plan_id: planId ? Number(planId) : undefined,
        amount: amount.trim() ? Number(amount) : undefined,
        coupon_code: coupon.trim() || undefined,
        billing_start: start || undefined,
        billing_end: end || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success("Đã tạo hóa đơn chờ thanh toán (sandbox).");
      const nextRange = getVietnamDefaultDateRange();
      setStart(nextRange.from);
      setEnd(nextRange.to);
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      setErrors({
        tenant_id: firstFieldError(fieldErrors, "tenant_id"),
        amount: firstFieldError(fieldErrors, "amount"),
        coupon_code: firstFieldError(fieldErrors, "coupon_code"),
        billing_start: firstFieldError(fieldErrors, "billing_start"),
        billing_end: firstFieldError(fieldErrors, "billing_end"),
      });
      const message = describeMutationError(caught, "Tạo hóa đơn thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Tạo hóa đơn nền tảng"
      description="Hóa đơn được tạo ở trạng thái chờ thanh toán (sandbox). Có thể áp mã giảm giá hợp lệ."
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="invoice-tenant" className={SA_LABEL}>Cửa hàng *</label>
            <select
              id="invoice-tenant"
              value={tenantId}
              onChange={(event) => {
                setTenantId(event.target.value);
                setErrors((prev) => ({ ...prev, tenant_id: undefined }));
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">-- Chọn cửa hàng --</option>
              {tenantsOptions.rows.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.id}
                </option>
              ))}
            </select>
            <FieldError id="invoice-tenant-error" message={errors.tenant_id} />
          </div>
          <div>
            <label htmlFor="invoice-plan" className={SA_LABEL}>Gói dịch vụ (tùy chọn)</label>
            <select
              id="invoice-plan"
              value={planId}
              onChange={(event) => setPlanId(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Theo số tiền nhập tay</option>
              {plansOptions.rows.map((plan) => (
                <option key={plan.id} value={String(plan.id)}>
                  {plan.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="invoice-amount" className={SA_LABEL}>Số tiền (VNĐ, tùy chọn)</label>
            <input
              id="invoice-amount"
              type="number"
              min="0"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              placeholder="Để trống = theo giá gói"
            />
            <FieldError id="invoice-amount-error" message={errors.amount} />
          </div>
          <div>
            <label htmlFor="invoice-coupon" className={SA_LABEL}>Mã giảm giá</label>
            <input
              id="invoice-coupon"
              value={coupon}
              onChange={(event) => setCoupon(event.target.value.toUpperCase())}
              className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
            />
            <FieldError id="invoice-coupon-error" message={errors.coupon_code} />
          </div>
          <div>
            <label htmlFor="invoice-start" className={SA_LABEL}>Kỳ bắt đầu</label>
            <DatePicker
              id="invoice-start"
              mode="date"
              tone="superadmin"
              value={start}
              onChange={(value) => {
                setStart(value);
                setErrors((prev) => ({ ...prev, billing_start: undefined }));
              }}
              error={errors.billing_start}
              errorId="invoice-start-error"
              onInvalidChange={(invalid) => {
                startInvalidRef.current = invalid;
              }}
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="invoice-end" className={SA_LABEL}>Kỳ kết thúc</label>
            <DatePicker
              id="invoice-end"
              mode="date"
              tone="superadmin"
              value={end}
              onChange={(value) => {
                setEnd(value);
                setErrors((prev) => ({ ...prev, billing_end: undefined }));
              }}
              error={errors.billing_end}
              errorId="invoice-end-error"
              onInvalidChange={(invalid) => {
                endInvalidRef.current = invalid;
              }}
              className="mt-1.5"
            />
          </div>
        </div>
        <div>
          <label htmlFor="invoice-notes" className={SA_LABEL}>Ghi chú</label>
          <textarea
            id="invoice-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
        </div>
        {apiError ? (
          <Notice tone="danger" role="alert">
            {apiError}
          </Notice>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            {busy ? "Đang tạo…" : "Tạo hóa đơn"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
