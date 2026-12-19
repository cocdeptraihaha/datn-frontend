"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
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
import { featureFlagDateTime as dateTime, type FeatureFlag } from "./types";
import FlagFormDialog from "./FlagFormDialog";
import FlagDeleteDialog from "./FlagDeleteDialog";

export default function FeatureFlagsList() {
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

  const [formTarget, setFormTarget] = useState<{ flag: FeatureFlag | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeatureFlag | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Website Builder" title="Cờ tính năng" />
        <AccessDeniedBlock message="Bạn không có quyền xem cờ tính năng (flags.view)." />
      </div>
    );
  }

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
          <button type="button" onClick={() => setFormTarget({ flag })} className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(flag)}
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
              <button type="button" onClick={() => setFormTarget({ flag: null })} className={cn(SA_BTN, SA_FOCUS)}>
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

      {formTarget ? (
        <FlagFormDialog
          key={formTarget.flag ? `edit-${formTarget.flag.id}` : "create"}
          flag={formTarget.flag}
          onClose={() => setFormTarget(null)}
          onDone={() => {
            setFormTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <FlagDeleteDialog
          key={`delete-${deleteTarget.id}`}
          flag={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDone={() => {
            setDeleteTarget(null);
            void list.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
