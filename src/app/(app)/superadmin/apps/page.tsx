"use client";

import { useMemo, useState } from "react";
import {
  Blocks,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  getApiStatus,
  useSuperAdminDetail,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  FieldError,
  LoadingBlock,
  Modal,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN,
  SA_BTN_DANGER,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type AppItem = {
  id: number;
  name: string;
  client_id: string;
  scopes?: string | null;
  redirect_uri: string;
  is_active: boolean;
  installations_count?: number | null;
};

type AppFormState = {
  name: string;
  client_id: string;
  client_secret: string;
  scopes: string;
  redirect_uri: string;
  is_active: boolean;
};

type AppFieldErrors = Partial<Record<keyof AppFormState, string>>;

type AppModalState =
  | { mode: "create" }
  | { mode: "edit"; app: AppItem }
  | null;

const emptyForm = (): AppFormState => ({
  name: "",
  client_id: "",
  client_secret: "",
  scopes: "",
  redirect_uri: "",
  is_active: true,
});

const formFromApp = (app: AppItem): AppFormState => ({
  name: app.name?.trim() ?? "",
  client_id: app.client_id?.trim() ?? "",
  client_secret: "",
  scopes: app.scopes ?? "",
  redirect_uri: app.redirect_uri?.trim() ?? "",
  is_active: Boolean(app.is_active),
});

function AppFormFields({
  mode,
  app,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  app: AppItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isCreate = mode === "create";
  const [form, setForm] = useState<AppFormState>(() =>
    !isCreate && app ? formFromApp(app) : emptyForm(),
  );
  const [fieldErrors, setFieldErrors] = useState<AppFieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updateForm = <K extends keyof AppFormState>(key: K, value: AppFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setApiError(null);
  };

  const submitForm = async () => {
    if (saving) return;
    const errors: AppFieldErrors = {};
    const name = form.name.trim();
    const clientId = form.client_id.trim();
    const clientSecret = form.client_secret.trim();
    const redirectUri = form.redirect_uri.trim();

    if (!name) errors.name = "Vui lòng nhập tên ứng dụng.";
    if (!clientId) errors.client_id = "Vui lòng nhập client_id.";
    if (isCreate && !clientSecret) {
      errors.client_secret = "Vui lòng nhập client_secret.";
    }
    if (!redirectUri) {
      errors.redirect_uri = "Vui lòng nhập redirect_uri.";
    } else {
      try {
        new URL(redirectUri);
      } catch {
        errors.redirect_uri = "redirect_uri phải là URL hợp lệ (ví dụ https://app.example.com/callback).";
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload: Record<string, unknown> = {
      name,
      client_id: clientId,
      scopes: form.scopes.trim() ? form.scopes.trim() : null,
      redirect_uri: redirectUri,
      is_active: form.is_active,
    };
    if (clientSecret) payload.client_secret = clientSecret;

    setSaving(true);
    setApiError(null);
    try {
      if (isCreate) {
        await api.post(superadminEndpoint("apps"), payload);
        toast.success("Đã tạo ứng dụng.");
      } else if (app) {
        await api.put(superadminEndpoint("apps", app.id), payload);
        toast.success("Đã cập nhật ứng dụng.");
      }
      onSaved();
      onClose();
    } catch (error: unknown) {
      const fieldErrorsFromApi = getApiFieldErrors(error);
      setFieldErrors({
        name: firstFieldError(fieldErrorsFromApi, "name"),
        client_id: firstFieldError(fieldErrorsFromApi, "client_id"),
        client_secret: firstFieldError(fieldErrorsFromApi, "client_secret"),
        scopes: firstFieldError(fieldErrorsFromApi, "scopes"),
        redirect_uri: firstFieldError(fieldErrorsFromApi, "redirect_uri"),
        is_active: firstFieldError(fieldErrorsFromApi, "is_active"),
      });
      const message = describeMutationError(error, "Không thể lưu ứng dụng.");
      setApiError(message);
      toast.error(message);
      console.error("[superadmin/apps] save error", getApiStatus(error) ?? "unknown");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="app-name" className={SA_LABEL}>
            Tên ứng dụng *
          </label>
          <input
            id="app-name"
            value={form.name}
            onChange={(event) => updateForm("name", event.target.value)}
            aria-invalid={fieldErrors.name ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError id="app-name-error" message={fieldErrors.name} />
        </div>
        <div>
          <label htmlFor="app-client-id" className={SA_LABEL}>
            client_id *
          </label>
          <input
            id="app-client-id"
            value={form.client_id}
            onChange={(event) => updateForm("client_id", event.target.value)}
            aria-invalid={fieldErrors.client_id ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-client-id-error" message={fieldErrors.client_id} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="app-client-secret" className={SA_LABEL}>
            {isCreate ? "client_secret *" : "client_secret mới (không bắt buộc)"}
          </label>
          <input
            id="app-client-secret"
            type="password"
            autoComplete="new-password"
            value={form.client_secret}
            onChange={(event) => updateForm("client_secret", event.target.value)}
            aria-invalid={fieldErrors.client_secret ? true : undefined}
            placeholder={isCreate ? "" : "Để trống để giữ nguyên client_secret hiện tại"}
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-client-secret-error" message={fieldErrors.client_secret} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="app-redirect-uri" className={SA_LABEL}>
            redirect_uri *
          </label>
          <input
            id="app-redirect-uri"
            value={form.redirect_uri}
            onChange={(event) => updateForm("redirect_uri", event.target.value)}
            aria-invalid={fieldErrors.redirect_uri ? true : undefined}
            placeholder="https://app.example.com/callback"
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-redirect-uri-error" message={fieldErrors.redirect_uri} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="app-scopes" className={SA_LABEL}>
            Scopes (không bắt buộc)
          </label>
          <textarea
            id="app-scopes"
            value={form.scopes}
            onChange={(event) => updateForm("scopes", event.target.value)}
            aria-invalid={fieldErrors.scopes ? true : undefined}
            rows={2}
            placeholder="orders.write products.read"
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-scopes-error" message={fieldErrors.scopes} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={form.is_active}
          onChange={(event) => updateForm("is_active", event.target.checked)}
          className={cn("h-4 w-4 accent-[var(--sa-accent)]", SA_FOCUS)}
        />
        Đang bật (is_active)
      </label>
      {fieldErrors.is_active ? (
        <FieldError id="app-is-active-error" message={fieldErrors.is_active} />
      ) : null}
      {apiError ? (
        <Notice tone="danger" role="alert">
          {apiError}
        </Notice>
      ) : null}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={() => void submitForm()}
          disabled={saving}
          className={cn(SA_BTN, SA_FOCUS)}
        >
          {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          {saving ? "Đang lưu…" : isCreate ? "Tạo ứng dụng" : "Lưu thay đổi"}
        </button>
      </div>
    </div>
  );
}

export default function SuperadminAppsPage() {
  const access = useSuperAdminAccess();
  const isSuperAdmin = access.role === "super_admin";
  const canView = isSuperAdmin && access.can(PERMISSIONS.appsView);
  const canManage = isSuperAdmin && access.can(PERMISSIONS.appsManage);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const params = useMemo(
    () => ({ page, ...(search.trim() ? { search: search.trim() } : {}) }),
    [page, search],
  );
  const list = useSuperAdminList<AppItem>("apps", params, canView);

  const [modal, setModal] = useState<AppModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<AppItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const editingId = modal?.mode === "edit" ? modal.app.id : 0;
  const detailQuery = useSuperAdminDetail<AppItem>("apps", editingId, canView && editingId > 0);
  const editing = modal?.mode === "edit";
  const detailLoading = editing && detailQuery.isLoading;

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Ứng dụng" />
        <AccessDeniedBlock message="Bạn không có quyền xem ứng dụng (apps.view, chỉ dành cho Super Admin)." />
      </div>
    );
  }

  const openCreate = () => {
    setModal({ mode: "create" });
  };

  const openEdit = (app: AppItem) => {
    setModal({ mode: "edit", app });
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.delete(superadminEndpoint("apps", deleteTarget.id));
      toast.success("Đã xóa ứng dụng.");
      setDeleteTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const status = getApiStatus(error);
      const fallback =
        status === 409
          ? "Ứng dụng đã có lượt cài đặt nên không thể xóa."
          : "Không thể xóa ứng dụng.";
      const message = describeMutationError(error, fallback);
      setDeleteError(message);
      toast.error(message);
      console.error("[superadmin/apps] delete error", status ?? "unknown");
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: ResourceColumn<AppItem>[] = [
    {
      key: "name",
      header: "Ứng dụng",
      render: (row) => (
        <div className="min-w-0">
          <p className="break-words font-semibold">{row.name?.trim() || "Chưa đặt tên"}</p>
          <p className={cn("mt-0.5 break-all font-mono text-xs", SA_MUTED)}>
            client_id: {row.client_id || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "scopes",
      header: "Scopes",
      render: (row) => (
        <span className="break-words font-mono text-xs">{row.scopes?.trim() || "—"}</span>
      ),
    },
    {
      key: "redirect_uri",
      header: "Redirect URI",
      render: (row) => (
        <span className="break-all font-mono text-xs">{row.redirect_uri || "—"}</span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => (
        <StatusBadge
          status={row.is_active ? "active" : "inactive"}
          label={row.is_active ? "Đang bật" : "Đang tắt"}
        />
      ),
    },
    {
      key: "installations",
      header: "Lượt cài đặt",
      headerClassName: "text-right",
      className: "text-right tabular-nums",
      render: (row) => row.installations_count ?? 0,
    },
  ];

  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(row)}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(row);
            }}
            className={cn(SA_BTN_DANGER, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Xóa
          </button>
        </div>
      ),
    });
  }

  const editInitial = modal?.mode === "edit" ? (detailQuery.data ?? modal.app) : null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Ứng dụng"
        description="Quản lý ứng dụng OAuth trên nền tảng. client_secret chỉ được ghi khi tạo/sửa và không bao giờ hiển thị lại trong giao diện hay phản hồi."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo ứng dụng
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void list.refetch()}
              disabled={list.isFetching}
              className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
            >
              <RefreshCw
                className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")}
                aria-hidden="true"
              />
              Làm mới
            </button>
          </>
        }
      />

      <Panel title="Tìm kiếm ứng dụng">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            void list.refetch();
          }}
          className="relative max-w-md"
        >
          <label htmlFor="app-search" className="sr-only">
            Tìm ứng dụng
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-muted)]"
            aria-hidden="true"
          />
          <input
            id="app-search"
            type="search"
            placeholder="Tìm theo tên hoặc client_id…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className={cn(SA_INPUT, "pl-9", SA_FOCUS)}
          />
        </form>
      </Panel>

      <div className="space-y-2">
        <ResourceTable
          label="Danh sách ứng dụng"
          rows={list.rows}
          columns={columns}
          rowKey={(row) => row.id}
          loading={list.isLoading}
          error={list.isError ? list.error : null}
          isFetching={list.isFetching}
          onRetry={() => void list.refetch()}
          pageInfo={list.pageInfo}
          onPageChange={setPage}
          itemLabel="ứng dụng"
          emptyMessage={search.trim() ? `Không tìm thấy ứng dụng nào khớp “${search.trim()}”.` : "Chưa có ứng dụng nào."}
          minWidth={960}
        />
      </div>

      {modal ? (
        <Modal
          title={editing ? "Chỉnh sửa ứng dụng" : "Tạo ứng dụng"}
          description={
            editing
              ? "Để trống client_secret nếu muốn giữ nguyên giá trị hiện tại."
              : "client_secret là trường chỉ ghi; hệ thống không trả lại hay hiển thị giá trị này sau khi lưu."
          }
          onClose={() => setModal(null)}
          wide
        >
          {detailLoading ? (
            <LoadingBlock label="Đang tải thông tin ứng dụng…" />
          ) : (
            <AppFormFields
              key={
                modal.mode === "edit"
                  ? `edit-${modal.app.id}-${detailQuery.data ? "detail" : "row"}`
                  : "create"
              }
              mode={modal.mode}
              app={editInitial}
              onClose={() => setModal(null)}
              onSaved={() => void list.refetch()}
            />
          )}
        </Modal>
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Xóa ứng dụng"
          description={`Ứng dụng: ${deleteTarget.name || `#${deleteTarget.id}`}`}
          confirmLabel="Xóa ứng dụng"
          tone="danger"
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDelete()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            Ứng dụng đã có lượt cài đặt (installations_count &gt; 0) sẽ không thể xóa; backend từ chối với mã 409 và dữ liệu cài đặt được giữ nguyên.
          </p>
        </ConfirmDialog>
      ) : null}

      <p className={cn("flex items-center gap-1.5 text-xs", SA_MUTED)}>
        <Blocks className="h-3.5 w-3.5" aria-hidden="true" />
        client_secret không được trả về trong danh sách/chi tiết và không ghi ra log.
      </p>
    </div>
  );
}
