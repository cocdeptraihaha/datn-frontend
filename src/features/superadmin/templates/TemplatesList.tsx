"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { Eye, History, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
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
import {
  templatePages,
  templateDateTime as dateTime,
  type TemplateActionKind,
  type TemplateItem,
} from "./types";
import ImportPresets from "./ImportPresets";
import TemplateCreateDialog from "./TemplateCreateDialog";
import TemplateActionDialog from "./TemplateActionDialog";
import TemplatePreviewDialog from "./TemplatePreviewDialog";
import TemplateVersionsDialog from "./TemplateVersionsDialog";

export default function TemplatesList() {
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
  const [requestedPage, setPage] = useState(1);
  const perPage = 5;
  const lastPage = Math.max(1, Math.ceil(rows.length / perPage));
  const page = Math.min(requestedPage, lastPage);
  const client = useQueryClient();
  const onImported = (item: TemplateItem) => {
    setSearch("");
    setPage(1);
    client.setQueryData<{ data: TemplateItem[] }>(
      queryKeys.superadminList("templates", {}),
      (prev) => ({ ...prev, data: [item, ...(prev?.data ?? []).filter((x) => x.id !== item.id)] }),
    );
  };

  const [previewTarget, setPreviewTarget] = useState<TemplateItem | null>(null);
  const [versionsTarget, setVersionsTarget] = useState<TemplateItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{ kind: TemplateActionKind; template: TemplateItem } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Website Builder" title="Mẫu giao diện" />
        <AccessDeniedBlock message="Bạn không có quyền xem mẫu giao diện (templates.view)." />
      </div>
    );
  }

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
                  onClick={() => setActionTarget({ kind: "publish", template })}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  Xuất bản
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActionTarget({ kind: "hide", template })}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  Ẩn mẫu
                </button>
              )}
              {!template.is_default && template.status === 'published' && templatePages(template.data).some((page) => page.slug === 'home') ? (
                <button
                  type="button"
                  onClick={() => setActionTarget({ kind: "set-default", template })}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  Đặt mặc định
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setActionTarget({ kind: "delete", template })}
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
            {canManage && !statusFilter && !industryFilter && !list.isLoading && !list.isError && (
              <ImportPresets
                rows={list.rows}
                onImported={onImported}
                onDone={() => {
                  void client.invalidateQueries({ queryKey: ["superadmin", "templates"] });
                }}
              />
            )}
            {canManage ? (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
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
              onChange={(e) => { setPage(1); setSearch(e.target.value); }}
              placeholder="Tên, slug, mô tả…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="template-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="template-status"
              value={statusFilter}
              onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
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
              onChange={(e) => { setPage(1); setIndustryFilter(e.target.value); }}
              placeholder="Thời trang, bán lẻ…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách mẫu giao diện"
        rows={[...rows]
          .sort((a, b) => Number(b.id) - Number(a.id))
          .slice((page - 1) * perPage, page * perPage)}
        pageInfo={{ page, lastPage, total: rows.length, perPage }}
        onPageChange={setPage}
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
        <TemplatePreviewDialog
          key={`preview-${previewTarget.id}`}
          template={previewTarget}
          onClose={() => setPreviewTarget(null)}
        />
      ) : null}

      {versionsTarget ? (
        <TemplateVersionsDialog
          key={`versions-${versionsTarget.id}`}
          template={versionsTarget}
          canManage={canManage}
          onClose={() => setVersionsTarget(null)}
          onRestored={() => void list.refetch()}
        />
      ) : null}

      {actionTarget ? (
        <TemplateActionDialog
          key={`${actionTarget.kind}-${actionTarget.template.id}`}
          kind={actionTarget.kind}
          template={actionTarget.template}
          onClose={() => setActionTarget(null)}
          onDone={() => {
            setActionTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {createOpen ? (
        <TemplateCreateDialog
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void list.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
