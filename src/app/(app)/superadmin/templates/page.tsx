"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, History, Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ConfirmDialog,
  ErrorBlock,
  FieldError,
  LoadingBlock,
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

type TemplateItem = {
  id: string | number;
  name?: string | null;
  slug?: string | null;
  industry?: string | null;
  description?: string | null;
  status?: string | null;
  is_default?: boolean | null;
  version?: number | string | null;
  required_plan_id?: number | null;
  data?: unknown;
  published_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type TemplateVersion = {
  version: string | number;
  note?: string | null;
  created_by?: string | number | null;
  created_at?: string | null;
};

type TemplateActionKind = "publish" | "hide" | "set-default" | "delete";

type TemplateForm = {
  name: string;
  slug: string;
  industry: string;
  description: string;
  dataJson: string;
};

type TemplateDetail = TemplateItem & { versions?: TemplateVersion[] | null };

const EMPTY_FORM: TemplateForm = {
  name: "",
  slug: "",
  industry: "",
  description: "",
  dataJson: "",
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

const templatePages = (data: unknown): Array<{ slug?: string; title?: string; page_type?: string }> => {
  if (!data || typeof data !== "object") return [];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.pages)) {
    return record.pages
      .filter((page): page is Record<string, unknown> => Boolean(page) && typeof page === "object")
      .map((page) => ({
        slug: typeof page.slug === "string" ? page.slug : undefined,
        title: typeof page.title === "string" ? page.title : undefined,
        page_type: typeof page.page_type === "string" ? page.page_type : undefined,
      }));
  }
  return [
    {
      slug: typeof record.slug === "string" ? record.slug : "home",
      title: typeof record.title === "string" ? record.title : "Trang chủ",
      page_type: typeof record.page_type === "string" ? record.page_type : "home",
    },
  ];
};

export default function SuperAdminTemplatesPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.templatesView);
  const canManage = access.can(PERMISSIONS.templatesManage);

  const [statusFilter, setStatusFilter] = useState("");
  const [industryFilter, setIndustryFilter] = useState("");
  const [search, setSearch] = useState("");

  const params = useMemo(() => {
    const next: Record<string, string> = {};
    if (statusFilter) next.status = statusFilter;
    if (industryFilter.trim()) next.industry = industryFilter.trim();
    return next;
  }, [statusFilter, industryFilter]);

  const list = useSuperAdminList<TemplateItem>("templates", params, canView);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return list.rows;
    return list.rows.filter((template) =>
      `${template.name || ""} ${template.slug || ""} ${template.description || ""}`.toLowerCase().includes(query),
    );
  }, [list.rows, search]);

  const [previewTarget, setPreviewTarget] = useState<TemplateItem | null>(null);
  const [versionsTarget, setVersionsTarget] = useState<TemplateItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{ kind: TemplateActionKind; template: TemplateItem } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<TemplateVersion | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<TemplateForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof TemplateForm, string>>>({});
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [createBusy, setCreateBusy] = useState(false);

  const detailQuery = useQuery({
    queryKey: ["superadmin", "templates", "detail", String(versionsTarget?.id ?? "")],
    queryFn: async () =>
      unwrapData<TemplateDetail | null>(
        (await api.get(superadminEndpoint("templates", versionsTarget?.id ?? ""))).data,
      ) ?? null,
    enabled: Boolean(versionsTarget),
  });
  const versions = detailQuery.data?.versions ?? [];

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Website Builder" title="Mẫu giao diện" />
        <AccessDeniedBlock message="Bạn không có quyền xem mẫu giao diện (templates.view)." />
      </div>
    );
  }

  const submitAction = async () => {
    if (!actionTarget || actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      if (actionTarget.kind === "delete") {
        await api.delete(superadminEndpoint("templates", actionTarget.template.id));
        toast.success("Đã xóa mẫu giao diện.");
      } else {
        await api.post(`${superadminEndpoint("templates", actionTarget.template.id)}/${actionTarget.kind}`);
        toast.success(
          actionTarget.kind === "publish"
            ? "Đã xuất bản mẫu."
            : actionTarget.kind === "hide"
              ? "Đã ẩn mẫu (trang đang chạy không bị ảnh hưởng)."
              : "Đã đặt mẫu mặc định cho cửa hàng mới.",
        );
      }
      setActionTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "template") ||
        firstFieldError(fieldErrors, "data") ||
        describeMutationError(error, "Thao tác mẫu thất bại.");
      setActionError(message);
      toast.error(message);
    } finally {
      setActionBusy(false);
    }
  };

  const confirmRestore = async () => {
    if (!versionsTarget || !restoreTarget || restoreBusy) return;
    setRestoreBusy(true);
    setRestoreError(null);
    try {
      await api.post(
        `${superadminEndpoint("templates", versionsTarget.id)}/versions/${encodeURIComponent(String(restoreTarget.version))}/restore`,
      );
      toast.success("Đã khôi phục phiên bản mẫu.");
      setRestoreTarget(null);
      void detailQuery.refetch();
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Khôi phục phiên bản thất bại.");
      setRestoreError(message);
      toast.error(message);
    } finally {
      setRestoreBusy(false);
    }
  };

  const updateForm = <K extends keyof TemplateForm>(key: K, value: TemplateForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFormErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submitCreate = async () => {
    if (createBusy) return;
    const errors: Partial<Record<keyof TemplateForm, string>> = {};
    if (!form.name.trim()) errors.name = "Vui lòng nhập tên mẫu.";
    let parsedData: unknown = null;
    if (!form.dataJson.trim()) {
      errors.dataJson = "Vui lòng nhập dữ liệu Puck (JSON có content và root).";
    } else {
      try {
        parsedData = JSON.parse(form.dataJson);
        if (!parsedData || typeof parsedData !== "object" || Array.isArray(parsedData)) {
          errors.dataJson = "Dữ liệu Puck phải là object JSON.";
        }
      } catch {
        errors.dataJson = "JSON không hợp lệ.";
      }
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setCreateBusy(true);
    setFormApiError(null);
    try {
      await api.post(superadminEndpoint("templates"), {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        industry: form.industry.trim() || undefined,
        description: form.description.trim() || undefined,
        data: parsedData,
      });
      toast.success("Đã tạo mẫu giao diện ở trạng thái bản nháp.");
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      void list.refetch();
    } catch (error: unknown) {
      const apiErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof TemplateForm, string>> = {};
      (["name", "slug", "industry", "description"] as const).forEach((field) => {
        const message = firstFieldError(apiErrors, field);
        if (message) mapped[field] = message;
      });
      const dataError = firstFieldError(apiErrors, "data");
      if (dataError) mapped.dataJson = dataError;
      setFormErrors(mapped);
      const message = describeMutationError(error, "Tạo mẫu thất bại.");
      setFormApiError(message);
      toast.error(message);
    } finally {
      setCreateBusy(false);
    }
  };

  const columns: ResourceColumn<TemplateItem>[] = [
    {
      key: "template",
      header: "Mẫu giao diện",
      render: (template) => (
        <div>
          <p className="font-semibold">{template.name?.trim() || template.slug?.trim() || `Mẫu #${template.id}`}</p>
          <p className={cn("text-xs font-mono", SA_MUTED)}>{template.slug || "—"}</p>
          {template.description ? <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{template.description}</p> : null}
        </div>
      ),
    },
    {
      key: "industry",
      header: "Ngành nghề",
      render: (template) => <span className="text-xs">{template.industry?.trim() || "—"}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (template) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={template.status || "draft"} />
          {template.is_default ? <StatusBadge status="active" label="Mặc định" /> : null}
        </div>
      ),
    },
    {
      key: "version",
      header: "Phiên bản",
      render: (template) => <span className="text-xs">{template.version ? `v${template.version}` : "—"}</span>,
    },
    {
      key: "updated",
      header: "Cập nhật",
      className: "whitespace-nowrap",
      render: (template) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(template.updated_at)}</span>,
    },
    {
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (template) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewTarget(template)}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Xem trước
          </button>
          <button
            type="button"
            onClick={() => setVersionsTarget(template)}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" /> Phiên bản
          </button>
          {canManage ? (
            <>
              {template.status !== "published" ? (
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setActionTarget({ kind: "publish", template });
                  }}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  Xuất bản
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setActionTarget({ kind: "hide", template });
                  }}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  Ẩn mẫu
                </button>
              )}
              {!template.is_default ? (
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setActionTarget({ kind: "set-default", template });
                  }}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  Đặt mặc định
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setActionTarget({ kind: "delete", template });
                }}
                aria-label={`Xóa mẫu ${template.name || template.id}`}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Website Builder"
        title="Thư viện mẫu giao diện"
        description="Quản lý mẫu Puck theo ngành, xem nội dung trang, xuất bản/ẩn, mẫu mặc định và phiên bản có thể khôi phục. Ẩn mẫu không làm hỏng trang đang chạy."
        actions={
          <>
            {canManage ? (
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setFormErrors({});
                  setFormApiError(null);
                  setCreateOpen(true);
                }}
                className={cn(SA_BTN, SA_FOCUS)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo mẫu
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Notice tone="muted">
        Nội dung mẫu là dữ liệu Puck (`pages` hoặc một trang với `content` và `root`). Component premium trong mẫu bị kiểm tra theo registry khi lưu/publish.
      </Notice>

      <Panel title="Bộ lọc mẫu">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="template-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="template-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tên, slug, mô tả…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="template-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="template-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="draft">Bản nháp</option>
              <option value="published">Đã xuất bản</option>
              <option value="hidden">Đang ẩn</option>
            </select>
          </div>
          <div>
            <label htmlFor="template-industry" className={SA_LABEL}>Ngành nghề</label>
            <input
              id="template-industry"
              value={industryFilter}
              onChange={(event) => setIndustryFilter(event.target.value)}
              placeholder="Thời trang, bán lẻ…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách mẫu giao diện"
        rows={rows}
        columns={columns}
        rowKey={(template) => template.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="mẫu"
        emptyMessage="Chưa có mẫu giao diện nào."
        minWidth={1080}
      />

      {previewTarget ? (
        <Modal
          title={`Xem trước: ${previewTarget.name || previewTarget.id}`}
          description="Cấu trúc trang trong mẫu; component React mới do developer viết."
          onClose={() => setPreviewTarget(null)}
          wide
        >
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className={cn("text-xs", SA_MUTED)}>Trạng thái</dt><dd className="mt-0.5"><StatusBadge status={previewTarget.status || "draft"} /></dd></div>
            <div><dt className={cn("text-xs", SA_MUTED)}>Ngành nghề</dt><dd className="mt-0.5">{previewTarget.industry || "—"}</dd></div>
            <div><dt className={cn("text-xs", SA_MUTED)}>Phiên bản</dt><dd className="mt-0.5">{previewTarget.version ? `v${previewTarget.version}` : "—"}</dd></div>
            <div><dt className={cn("text-xs", SA_MUTED)}>Xuất bản lúc</dt><dd className="mt-0.5">{dateTime(previewTarget.published_at)}</dd></div>
          </dl>
          <div className="mt-4">
            <h3 className={cn("mb-2 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>Trang trong mẫu</h3>
            {templatePages(previewTarget.data).length === 0 ? (
              <Notice tone="muted">Không đọc được danh sách trang từ dữ liệu mẫu.</Notice>
            ) : (
              <ul className="space-y-1 text-sm">
                {templatePages(previewTarget.data).map((page, index) => (
                  <li key={`${page.slug || index}`} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    <span className="font-mono text-xs">{page.slug || "—"}</span>
                    <span className="mx-2">·</span>
                    {page.title || "Không tiêu đề"}
                    {page.page_type ? <span className={cn("ml-2 text-xs", SA_MUTED)}>({page.page_type})</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {previewTarget.description ? (
            <p className={cn("mt-4 text-sm", SA_MUTED)}>{previewTarget.description}</p>
          ) : null}
        </Modal>
      ) : null}

      {versionsTarget ? (
        <Modal
          title={`Phiên bản mẫu: ${versionsTarget.name || versionsTarget.id}`}
          description="Khôi phục phiên bản trước; bản hiện tại vẫn giữ trong lịch sử (tạo phiên bản mới)."
          onClose={() => {
            setVersionsTarget(null);
            setRestoreTarget(null);
          }}
          wide
        >
          {detailQuery.isLoading ? (
            <LoadingBlock label="Đang tải phiên bản…" />
          ) : detailQuery.isError ? (
            isApiUnavailable(detailQuery.error) ? (
              <ApiUnavailableBlock
                endpoint={`GET /superadmin/templates/${versionsTarget.id}`}
                onRetry={() => void detailQuery.refetch()}
                retrying={detailQuery.isFetching}
              />
            ) : (
              <ErrorBlock error={detailQuery.error} onRetry={() => void detailQuery.refetch()} retrying={detailQuery.isFetching} />
            )
          ) : versions.length === 0 ? (
            <Notice tone="muted">Chưa có phiên bản nào.</Notice>
          ) : (
            <ul className="space-y-2">
              {versions.map((version) => {
                const current = Number(version.version) === Number(detailQuery.data?.version);
                return (
                  <li key={String(version.version)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                    <div>
                      <p className="font-semibold">
                        v{version.version}
                        {current ? " (hiện tại)" : ""}
                      </p>
                      <p className={cn("text-xs", SA_MUTED)}>
                        {dateTime(version.created_at)}
                        {version.note ? ` · ${version.note}` : ""}
                      </p>
                    </div>
                    {canManage && !current ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRestoreError(null);
                          setRestoreTarget(version);
                        }}
                        className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Khôi phục
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Modal>
      ) : null}

      {actionTarget ? (
        <ConfirmDialog
          title={
            actionTarget.kind === "publish"
              ? "Xuất bản mẫu"
              : actionTarget.kind === "hide"
                ? "Ẩn mẫu"
                : actionTarget.kind === "set-default"
                  ? "Đặt mẫu mặc định"
                  : "Xóa mẫu"
          }
          description={`Mẫu: ${actionTarget.template.name || actionTarget.template.id}`}
          confirmLabel={
            actionTarget.kind === "publish"
              ? "Xuất bản"
              : actionTarget.kind === "hide"
                ? "Ẩn mẫu"
                : actionTarget.kind === "set-default"
                  ? "Đặt mặc định"
                  : "Xóa mẫu"
          }
          tone={actionTarget.kind === "hide" || actionTarget.kind === "delete" ? "danger" : "primary"}
          busy={actionBusy}
          error={actionError}
          onCancel={() => setActionTarget(null)}
          onConfirm={() => void submitAction()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            {actionTarget.kind === "hide"
              ? "Mẫu sẽ không còn dùng cho cửa hàng mới; các trang đã xuất bản vẫn hoạt động bình thường."
              : actionTarget.kind === "set-default"
                ? "Chỉ mẫu đã xuất bản mới đặt được làm mặc định; cửa hàng mới sẽ nhận mẫu này."
                : actionTarget.kind === "delete"
                  ? "Mẫu sẽ bị xóa khỏi thư viện; không xóa nội dung đã áp dụng cho cửa hàng."
                  : "Mẫu sẽ khả dụng theo quyền gói và cửa hàng."}
          </p>
        </ConfirmDialog>
      ) : null}

      {restoreTarget && versionsTarget ? (
        <ConfirmDialog
          title="Khôi phục phiên bản mẫu"
          description={`Phiên bản v${restoreTarget.version}`}
          confirmLabel="Khôi phục"
          tone="danger"
          busy={restoreBusy}
          error={restoreError}
          onCancel={() => setRestoreTarget(null)}
          onConfirm={() => void confirmRestore()}
        >
          <p className={cn("text-sm", SA_MUTED)}>Nội dung phiên bản đã chọn sẽ được tạo thành phiên bản mới; lịch sử hiện tại vẫn giữ.</p>
        </ConfirmDialog>
      ) : null}

      {createOpen ? (
        <Modal title="Tạo mẫu giao diện" description="Mẫu mới ở trạng thái bản nháp. Dán dữ liệu Puck hợp lệ (JSON có `content` và `root`)." onClose={() => setCreateOpen(false)} wide>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="template-name" className={SA_LABEL}>Tên mẫu *</label>
                <input id="template-name" value={form.name} onChange={(event) => updateForm("name", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="template-name-error" message={formErrors.name} />
              </div>
              <div>
                <label htmlFor="template-slug" className={SA_LABEL}>Slug</label>
                <input id="template-slug" value={form.slug} onChange={(event) => updateForm("slug", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} placeholder="retail-modern" />
                <FieldError id="template-slug-error" message={formErrors.slug} />
              </div>
              <div>
                <label htmlFor="template-industry-new" className={SA_LABEL}>Ngành nghề</label>
                <input id="template-industry-new" value={form.industry} onChange={(event) => updateForm("industry", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} placeholder="Thời trang" />
                <FieldError id="template-industry-new-error" message={formErrors.industry} />
              </div>
              <div>
                <label htmlFor="template-description" className={SA_LABEL}>Mô tả</label>
                <input id="template-description" value={form.description} onChange={(event) => updateForm("description", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="template-description-error" message={formErrors.description} />
              </div>
            </div>
            <div>
              <label htmlFor="template-data" className={SA_LABEL}>Dữ liệu Puck (JSON) *</label>
              <textarea
                id="template-data"
                value={form.dataJson}
                onChange={(event) => updateForm("dataJson", event.target.value)}
                rows={10}
                placeholder={'{"pages":[{"slug":"home","title":"Trang chủ","page_type":"home","data":{"content":[],"root":{}}}]}'}
                className={cn(SA_INPUT, "mt-1.5 h-auto py-2 font-mono text-xs", SA_FOCUS)}
              />
              <FieldError id="template-data-error" message={formErrors.dataJson} />
            </div>
            {formApiError ? <Notice tone="danger" role="alert">{formApiError}</Notice> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
              <button type="button" onClick={() => void submitCreate()} disabled={createBusy} className={cn(SA_BTN, SA_FOCUS)}>
                {createBusy ? "Đang tạo…" : "Tạo mẫu"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
