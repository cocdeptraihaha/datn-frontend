"use client";

import { useMemo, useState } from "react";
import { Blocks, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import {
  useSuperAdminDetail,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  LoadingBlock,
  Modal,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN,
  SA_BTN_DANGER,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_MUTED,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import AppFormFields, { type AppItem } from "./AppFormFields";
import AppDeleteDialog from "./AppDeleteDialog";

type AppModalState =
  | { mode: "create" }
  | { mode: "edit"; app: AppItem }
  | null;

export default function AppsList() {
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
            onClick={() => setModal({ mode: "edit", app: row })}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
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
              <button type="button" onClick={() => setModal({ mode: "create" })} className={cn(SA_BTN, SA_FOCUS)}>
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
        <AppDeleteDialog
          key={`delete-${deleteTarget.id}`}
          app={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDone={() => {
            setDeleteTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      <p className={cn("flex items-center gap-1.5 text-xs", SA_MUTED)}>
        <Blocks className="h-3.5 w-3.5" aria-hidden="true" />
        client_secret không được trả về trong danh sách/chi tiết và không ghi ra log.
      </p>
    </div>
  );
}
