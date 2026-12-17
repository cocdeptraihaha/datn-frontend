"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  FieldError,
  Modal,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type CouponItem = {
  id: number;
  code?: string | null;
  discount_type?: string | null;
  value?: number | string | null;
  max_redemptions?: number | null;
  redeemed_count?: number | null;
  starts_at?: string | null;
  expires_at?: string | null;
  is_active?: boolean | null;
  status?: string | null;
};

type CouponForm = {
  code: string;
  discountType: string;
  discountValue: string;
  maxUses: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
};

const EMPTY_FORM: CouponForm = {
  code: "",
  discountType: "percent",
  discountValue: "10",
  maxUses: "",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

const couponStatus = (coupon: CouponItem): string => {
  if (coupon.status) return coupon.status.toLowerCase();
  if (coupon.is_active === false) return "disabled";
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) return "expired";
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > Date.now()) return "pending";
  return "active";
};

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export default function SuperAdminCouponsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.couponsView);
  const canManage = access.can(PERMISSIONS.couponsManage);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const list = useSuperAdminList<CouponItem>("coupons", undefined, canView);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.rows.filter((coupon) => {
      if (query && !(coupon.code || "").toLowerCase().includes(query)) return false;
      if (statusFilter && couponStatus(coupon) !== statusFilter) return false;
      return true;
    });
  }, [list.rows, search, statusFilter]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CouponItem | null>(null);
  const [form, setForm] = useState<CouponForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CouponForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CouponItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Mã giảm giá" />
        <AccessDeniedBlock message="Bạn không có quyền xem mã giảm giá (coupons.view)." />
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setApiError(null);
    setModalOpen(true);
  };

  const openEdit = (coupon: CouponItem) => {
    setEditing(coupon);
    setForm({
      code: coupon.code || "",
      discountType: coupon.discount_type === "fixed" ? "fixed" : "percent",
      discountValue: String(coupon.value ?? ""),
      maxUses: coupon.max_redemptions !== null && coupon.max_redemptions !== undefined ? String(coupon.max_redemptions) : "",
      startsAt: coupon.starts_at
        ? new Date(new Date(coupon.starts_at).getTime() - new Date(coupon.starts_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
        : "",
      expiresAt: coupon.expires_at
        ? new Date(new Date(coupon.expires_at).getTime() - new Date(coupon.expires_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
        : "",
      isActive: coupon.is_active !== false,
    });
    setErrors({});
    setApiError(null);
    setModalOpen(true);
  };

  const update = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof CouponForm, string>> = {};
    const code = form.code.trim().toUpperCase();
    if (!code) next.code = "Vui lòng nhập mã giảm giá.";
    else if (!/^[A-Z0-9_-]+$/.test(code)) next.code = "Mã chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.";
    const value = Number(form.discountValue);
    if (!form.discountValue.trim() || !Number.isFinite(value) || value <= 0) {
      next.discountValue = "Giá trị giảm phải lớn hơn 0.";
    } else if (form.discountType === "percent" && value > 100) {
      next.discountValue = "Phần trăm giảm không vượt quá 100.";
    }
    if (form.maxUses.trim()) {
      const max = Number(form.maxUses);
      if (!Number.isInteger(max) || max < 1) next.maxUses = "Giới hạn lượt dùng phải là số nguyên dương.";
    }
    if (form.expiresAt && form.startsAt && new Date(form.expiresAt).getTime() <= new Date(form.startsAt).getTime()) {
      next.expiresAt = "Thời điểm hết hạn phải sau thời điểm bắt đầu.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    const payload = {
      code: form.code.trim().toUpperCase(),
      discount_type: form.discountType,
      value: Number(form.discountValue),
      max_redemptions: form.maxUses.trim() ? Number(form.maxUses) : null,
      starts_at: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      expires_at: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      is_active: form.isActive,
    };
    try {
      if (editing) {
        await api.put(superadminEndpoint("coupons", editing.id), payload);
        toast.success("Đã cập nhật mã giảm giá.");
      } else {
        await api.post(superadminEndpoint("coupons"), payload);
        toast.success("Đã tạo mã giảm giá.");
      }
      setModalOpen(false);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof CouponForm, string>> = {};
      const mapping: Record<string, keyof CouponForm> = {
        code: "code",
        discount_type: "discountType",
        value: "discountValue",
        discount_value: "discountValue",
        max_redemptions: "maxUses",
        max_uses: "maxUses",
        starts_at: "startsAt",
        expires_at: "expiresAt",
        is_active: "isActive",
      };
      for (const [apiKey, formKey] of Object.entries(mapping)) {
        const msg = firstFieldError(fieldErrors, apiKey);
        if (msg) mapped[formKey] = msg;
      }
      setErrors(mapped);
      const message = describeMutationError(error, "Lưu mã giảm giá thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.delete(superadminEndpoint("coupons", deleteTarget.id));
      toast.success("Đã xóa mã giảm giá.");
      setDeleteTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Không thể xóa mã giảm giá.");
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: ResourceColumn<CouponItem>[] = [
    {
      key: "code",
      header: "Mã",
      render: (coupon) => (
        <div>
          <p className="font-mono font-semibold">{coupon.code || "—"}</p>
          {coupon.starts_at ? (
            <p className={cn("text-xs", SA_MUTED)}>Từ: {dateTime(coupon.starts_at)}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "discount",
      header: "Giá trị giảm",
      render: (coupon) =>
        coupon.discount_type === "fixed"
          ? `${Number(coupon.value ?? 0).toLocaleString("vi-VN")} đ`
          : `${Number(coupon.value ?? 0)}%`,
    },
    {
      key: "uses",
      header: "Lượt dùng",
      render: (coupon) => (
        <span className="tabular-nums">
          {coupon.redeemed_count ?? 0}
          {coupon.max_redemptions ? ` / ${coupon.max_redemptions}` : " / không giới hạn"}
        </span>
      ),
    },
    {
      key: "expires",
      header: "Hết hạn",
      className: "whitespace-nowrap",
      render: (coupon) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(coupon.expires_at)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (coupon) => <StatusBadge status={couponStatus(coupon)} />,
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (coupon) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(coupon)}
            aria-label={`Chỉnh sửa mã ${coupon.code || coupon.id}`}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(coupon);
            }}
            aria-label={`Xóa mã ${coupon.code || coupon.id}`}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Xóa
          </button>
        </div>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Mã giảm giá đăng ký dịch vụ"
        description="Quản lý mã giảm giá cho phí SaaS: thời hạn, giới hạn lượt dùng và trạng thái."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo mã giảm giá
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Panel title="Bộ lọc mã giảm giá">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="coupon-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="coupon-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder="Mã hoặc mô tả…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="coupon-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="coupon-status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="active">Đang hoạt động</option>
              <option value="disabled">Đã tắt</option>
              <option value="expired">Hết hạn</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách mã giảm giá"
        rows={rows}
        columns={columns}
        rowKey={(coupon) => coupon.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="mã"
        emptyMessage="Chưa có mã giảm giá nào."
        minWidth={860}
      />

      {modalOpen ? (
        <Modal
          title={editing ? "Chỉnh sửa mã giảm giá" : "Tạo mã giảm giá"}
          onClose={() => setModalOpen(false)}
          wide
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="coupon-code" className={SA_LABEL}>Mã giảm giá *</label>
                <input
                  id="coupon-code"
                  value={form.code}
                  onChange={(event) => update("code", event.target.value.toUpperCase())}
                  aria-invalid={errors.code ? true : undefined}
                  className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
                  placeholder="WELCOME20"
                />
                <FieldError id="coupon-code-error" message={errors.code} />
              </div>
              <div>
                <label htmlFor="coupon-starts" className={SA_LABEL}>Bắt đầu hiệu lực</label>
                <input
                  id="coupon-starts"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => update("startsAt", event.target.value)}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FieldError id="coupon-starts-error" message={errors.startsAt} />
              </div>
              <div>
                <label htmlFor="coupon-type" className={SA_LABEL}>Loại giảm</label>
                <select
                  id="coupon-type"
                  value={form.discountType}
                  onChange={(event) => update("discountType", event.target.value)}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="percent">Phần trăm (%)</option>
                  <option value="fixed">Số tiền cố định (VNĐ)</option>
                </select>
                <FieldError id="coupon-type-error" message={errors.discountType} />
              </div>
              <div>
                <label htmlFor="coupon-value" className={SA_LABEL}>Giá trị giảm *</label>
                <input
                  id="coupon-value"
                  type="number"
                  min="0"
                  value={form.discountValue}
                  onChange={(event) => update("discountValue", event.target.value)}
                  aria-invalid={errors.discountValue ? true : undefined}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FieldError id="coupon-value-error" message={errors.discountValue} />
              </div>
              <div>
                <label htmlFor="coupon-max-uses" className={SA_LABEL}>Giới hạn lượt dùng</label>
                <input
                  id="coupon-max-uses"
                  type="number"
                  min="1"
                  value={form.maxUses}
                  onChange={(event) => update("maxUses", event.target.value)}
                  aria-invalid={errors.maxUses ? true : undefined}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                  placeholder="Để trống = không giới hạn"
                />
                <FieldError id="coupon-max-uses-error" message={errors.maxUses} />
              </div>
              <div>
                <label htmlFor="coupon-expires" className={SA_LABEL}>Hết hạn</label>
                <input
                  id="coupon-expires"
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(event) => update("expiresAt", event.target.value)}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FieldError id="coupon-expires-error" message={errors.expiresAt} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => update("isActive", event.target.checked)}
                className="h-4 w-4"
              />
              Kích hoạt mã giảm giá
            </label>
            {apiError ? (
              <div role="alert" className="rounded-lg border border-[color:var(--sa-danger)] p-3 text-sm text-[var(--sa-danger)]">
                {apiError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="button" onClick={() => void submit()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
                {saving ? "Đang lưu…" : editing ? "Cập nhật mã" : "Tạo mã giảm giá"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title={`Xóa mã ${deleteTarget.code || deleteTarget.id}`}
          description="Mã đã được sử dụng có thể bị backend chặn xóa; hãy tắt mã thay vì xóa."
          confirmLabel="Xóa mã"
          tone="danger"
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </div>
  );
}
