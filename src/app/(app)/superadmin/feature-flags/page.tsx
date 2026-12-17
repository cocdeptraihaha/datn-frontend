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
  Notice,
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

type FeatureFlag = {
  id: number;
  key?: string | null;
  name?: string | null;
  description?: string | null;
  default_enabled?: boolean | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type FlagForm = {
  key: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  isActive: boolean;
};

const EMPTY_FORM: FlagForm = {
  key: "",
  name: "",
  description: "",
  defaultEnabled: false,
  isActive: true,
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

export default function SuperAdminFeatureFlagsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.featureFlagsView);
  const canManage = access.can(PERMISSIONS.featureFlagsManage);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [defaultFilter, setDefaultFilter] = useState("");

  const list = useSuperAdminList<FeatureFlag>("feature-flags", undefined, canView);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.rows.filter((flag) => {
      if (query) {
        const haystack = `${flag.key || ""} ${flag.name || ""} ${flag.description || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (activeFilter === "true" && !flag.is_active) return false;
      if (activeFilter === "false" && flag.is_active) return false;
      if (defaultFilter === "true" && !flag.default_enabled) return false;
      if (defaultFilter === "false" && flag.default_enabled) return false;
      return true;
    });
  }, [list.rows, search, activeFilter, defaultFilter]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeatureFlag | null>(null);
  const [form, setForm] = useState<FlagForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FlagForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FeatureFlag | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Website Builder" title="Cờ tính năng" />
        <AccessDeniedBlock message="Bạn không có quyền xem cờ tính năng (flags.view)." />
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

  const openEdit = (flag: FeatureFlag) => {
    setEditing(flag);
    setForm({
      key: flag.key || "",
      name: flag.name || "",
      description: flag.description || "",
      defaultEnabled: Boolean(flag.default_enabled),
      isActive: flag.is_active !== false,
    });
    setErrors({});
    setApiError(null);
    setModalOpen(true);
  };

  const update = <K extends keyof FlagForm>(key: K, value: FlagForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FlagForm, string>> = {};
    if (!editing) {
      const key = form.key.trim();
      if (!key) next.key = "Vui lòng nhập khóa cờ.";
      else if (!/^[A-Za-z0-9_-]+$/.test(key)) {
        next.key = "Khóa chỉ gồm chữ, số, gạch dưới hoặc gạch ngang.";
      }
    }
    if (form.name.length > 255) next.name = "Tên tối đa 255 ký tự.";
    if (form.description.length > 1000) next.description = "Mô tả tối đa 1000 ký tự.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    try {
      if (editing) {
        await api.put(superadminEndpoint("feature-flags", editing.id), {
          name: form.name.trim() || undefined,
          description: form.description.trim() || null,
          default_enabled: form.defaultEnabled,
          is_active: form.isActive,
        });
        toast.success("Đã cập nhật cờ tính năng.");
      } else {
        await api.post(superadminEndpoint("feature-flags"), {
          key: form.key.trim(),
          name: form.name.trim() || null,
          description: form.description.trim() || null,
          default_enabled: form.defaultEnabled,
          is_active: form.isActive,
        });
        toast.success("Đã tạo cờ tính năng.");
      }
      setModalOpen(false);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof FlagForm, string>> = {};
      const map: Record<string, keyof FlagForm> = {
        key: "key",
        name: "name",
        description: "description",
        default_enabled: "defaultEnabled",
        is_active: "isActive",
      };
      for (const [apiKey, formKey] of Object.entries(map)) {
        const message = firstFieldError(fieldErrors, apiKey);
        if (message) mapped[formKey] = message;
      }
      setErrors(mapped);
      const message = describeMutationError(error, "Lưu cờ tính năng thất bại.");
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
      await api.delete(superadminEndpoint("feature-flags", deleteTarget.id));
      toast.success("Đã xóa cờ tính năng.");
      setDeleteTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Không thể xóa cờ tính năng.");
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: ResourceColumn<FeatureFlag>[] = [
    {
      key: "flag",
      header: "Cờ tính năng",
      render: (flag) => (
        <div>
          <p className="font-mono text-sm font-semibold">{flag.key || `#${flag.id}`}</p>
          <p className={cn("text-xs", SA_MUTED)}>{flag.name || "—"}</p>
          {flag.description ? <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{flag.description}</p> : null}
        </div>
      ),
    },
    {
      key: "default",
      header: "Mặc định toàn nền tảng",
      render: (flag) => (
        <StatusBadge
          status={flag.default_enabled ? "active" : "disabled"}
          label={flag.default_enabled ? "Bật mặc định" : "Tắt mặc định"}
        />
      ),
    },
    {
      key: "active",
      header: "Trạng thái cờ",
      render: (flag) => (
        <StatusBadge
          status={flag.is_active ? "active" : "disabled"}
          label={flag.is_active ? "Đang áp dụng" : "Ngừng áp dụng"}
        />
      ),
    },
    {
      key: "updated",
      header: "Cập nhật",
      className: "whitespace-nowrap",
      render: (flag) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(flag.updated_at || flag.created_at)}</span>,
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (flag) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <button type="button" onClick={() => openEdit(flag)} className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(flag);
            }}
            aria-label={`Xóa cờ ${flag.key || flag.id}`}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Website Builder"
        title="Cờ tính năng"
        description="Bật/tắt tính năng toàn nền tảng và ngoại lệ theo gói/cửa hàng. Thứ tự ưu tiên: ngoại lệ theo cửa hàng > tính năng theo gói > mặc định toàn nền tảng (khi cờ đang áp dụng)."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo cờ
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      <Notice tone="muted">
        Tắt quyền phải có hiệu lực ở cả giao diện và API merchant (`GET /api/admin/feature-flags`). Đo mức sử dụng trước, cảnh báo trước khi chặn; hạ gói không xóa dữ liệu.
      </Notice>

      <Panel title="Bộ lọc cờ tính năng">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="flag-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="flag-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Key, tên hoặc mô tả…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="flag-enabled" className={SA_LABEL}>Trạng thái cờ</label>
            <select
              id="flag-enabled"
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="true">Đang áp dụng</option>
              <option value="false">Ngừng áp dụng</option>
            </select>
          </div>
          <div>
            <label htmlFor="flag-default" className={SA_LABEL}>Mặc định</label>
            <select
              id="flag-default"
              value={defaultFilter}
              onChange={(event) => setDefaultFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="true">Bật mặc định</option>
              <option value="false">Tắt mặc định</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách cờ tính năng"
        rows={rows}
        columns={columns}
        rowKey={(flag) => flag.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="cờ"
        emptyMessage="Chưa có cờ tính năng nào."
        minWidth={860}
      />

      {modalOpen ? (
        <Modal title={editing ? "Chỉnh sửa cờ tính năng" : "Tạo cờ tính năng"} onClose={() => setModalOpen(false)} wide>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="flag-key" className={SA_LABEL}>Khóa * {editing ? "(không đổi được)" : ""}</label>
                <input
                  id="flag-key"
                  value={form.key}
                  onChange={(event) => update("key", event.target.value)}
                  disabled={Boolean(editing)}
                  className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
                  placeholder="new_checkout"
                />
                <FieldError id="flag-key-error" message={errors.key} />
              </div>
              <div>
                <label htmlFor="flag-name" className={SA_LABEL}>Tên</label>
                <input id="flag-name" value={form.name} onChange={(event) => update("name", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="flag-name-error" message={errors.name} />
              </div>
            </div>
            <div>
              <label htmlFor="flag-description" className={SA_LABEL}>Mô tả</label>
              <textarea id="flag-description" value={form.description} onChange={(event) => update("description", event.target.value)} rows={2} className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)} />
              <FieldError id="flag-description-error" message={errors.description} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.defaultEnabled} onChange={(event) => update("defaultEnabled", event.target.checked)} className="h-4 w-4" />
              Bật mặc định cho toàn nền tảng (khi cờ đang áp dụng)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(event) => update("isActive", event.target.checked)} className="h-4 w-4" />
              Cờ đang áp dụng (tắt để vô hiệu toàn bộ, bỏ qua mọi ngoại lệ)
            </label>
            {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
              <button type="button" onClick={() => void submit()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
                {saving ? "Đang lưu…" : editing ? "Cập nhật cờ" : "Tạo cờ"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title={`Xóa cờ ${deleteTarget.key || deleteTarget.id}`}
          description="Xóa cờ tính năng khỏi cấu hình nền tảng?"
          confirmLabel="Xóa cờ"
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
