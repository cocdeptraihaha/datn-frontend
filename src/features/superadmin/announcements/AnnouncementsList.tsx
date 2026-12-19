"use client";

import { useMemo, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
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
  announcementChannelLabel,
  announcementDateTime as dateTime,
  audienceSummary,
  type AnnouncementAction,
  type AnnouncementRow,
} from "./types";
import AnnouncementCreateDialog from "./AnnouncementCreateDialog";
import AnnouncementActionDialog from "./AnnouncementActionDialog";

export default function AnnouncementsList() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.announcementsView);
  const canManage = access.can(PERMISSIONS.announcementsManage);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const list = useSuperAdminList<AnnouncementRow>("announcements", undefined, canView);
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return list.rows.filter((row) => {
      if (needle) {
        const haystack = `${row.title || ""} ${row.body || ""}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (statusFilter && (row.status || "draft").toLowerCase() !== statusFilter) return false;
      return true;
    });
  }, [list.rows, search, statusFilter]);

  const [createOpen, setCreateOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<{ kind: AnnouncementAction; row: AnnouncementRow } | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Hỗ trợ khách hàng" title="Thông báo" />
        <AccessDeniedBlock message="Bạn không có quyền xem thông báo (announcements.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<AnnouncementRow>[] = [
    {
      key: "title",
      header: "Thông báo",
      render: (row) => (
        <div>
          <p className="font-semibold">{row.title?.trim() || `Thông báo #${row.id}`}</p>
          {row.body ? (
            <p className={cn("mt-0.5 max-w-[360px] truncate text-xs", SA_MUTED)}>{row.body}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "audience",
      header: "Đối tượng",
      render: (row) => <span className="text-xs">{audienceSummary(row)}</span>,
    },
    {
      key: "channel",
      header: "Kênh gửi",
      render: (row) => <span className="text-xs">{announcementChannelLabel(row.channel)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status || "draft"} />,
    },
    {
      key: "schedule",
      header: "Lịch phát / đã gửi",
      render: (row) => (
        <div className={cn("text-xs", SA_MUTED)}>
          {row.scheduled_at ? <p>Lên lịch: {dateTime(row.scheduled_at)}</p> : null}
          {row.published_at ? <p>Đã phát: {dateTime(row.published_at)}</p> : null}
          {row.revoked_at ? <p>Thu hồi: {dateTime(row.revoked_at)}</p> : null}
          {!row.scheduled_at && !row.published_at && !row.revoked_at ? <p>{dateTime(row.created_at)}</p> : null}
        </div>
      ),
    },
    {
      key: "deliveries",
      header: "Lượt giao",
      render: (row) => (
        <span className="tabular-nums text-xs">
          {row.deliveries_count === undefined || row.deliveries_count === null
            ? "Chưa có dữ liệu"
            : row.deliveries_count.toLocaleString("vi-VN")}
        </span>
      ),
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => {
        const status = (row.status || "draft").toLowerCase();
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            {status !== "published" && status !== "revoked" ? (
              <button
                type="button"
                onClick={() => setActionTarget({ kind: "publish", row })}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                Phát ngay
              </button>
            ) : null}
            {status === "scheduled" || status === "published" ? (
              <button
                type="button"
                onClick={() => setActionTarget({ kind: "revoke", row })}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                Thu hồi
              </button>
            ) : null}
          </div>
        );
      },
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Hỗ trợ khách hàng"
        title="Thông báo đến cửa hàng"
        description="Soạn thông báo theo tất cả cửa hàng, nhóm cửa hàng hoặc gói dịch vụ; lên lịch phát và thu hồi. Gửi idempotent theo cặp (thông báo, cửa hàng) để không gửi trùng; kênh hiện dùng in_app/email_simulated."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={() => setCreateOpen(true)} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo thông báo
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      <Notice tone="muted">
        Phát thông báo đã phát/lặp sẽ bỏ qua các cặp đã giao (trả số delivered/skipped). Thu hồi giữ lại bản ghi delivery nhưng ngừng hiển thị với merchant. Merchant đọc thông báo đã phát qua `/api/admin/announcements`.
      </Notice>

      <Panel title="Bộ lọc thông báo">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="announcement-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="announcement-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tiêu đề hoặc nội dung…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="announcement-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="announcement-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="draft">Bản nháp</option>
              <option value="scheduled">Đã lên lịch</option>
              <option value="published">Đã phát</option>
              <option value="revoked">Đã thu hồi</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách thông báo"
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="thông báo"
        emptyMessage="Chưa có thông báo nào."
        minWidth={1000}
      />

      {createOpen ? (
        <AnnouncementCreateDialog
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void list.refetch();
          }}
        />
      ) : null}

      {actionTarget ? (
        <AnnouncementActionDialog
          key={`action-${actionTarget.kind}-${actionTarget.row.id}`}
          kind={actionTarget.kind}
          row={actionTarget.row}
          onClose={() => setActionTarget(null)}
          onDone={() => {
            setActionTarget(null);
            void list.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
