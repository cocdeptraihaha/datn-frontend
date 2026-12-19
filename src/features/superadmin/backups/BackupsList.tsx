"use client";

import { useMemo, useState } from "react";
import { Archive, Plus, RefreshCw, ShieldCheck } from "lucide-react";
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
  backupDateTime as dateTime,
  backupStatusLabel as statusLabel,
  backupStatusTone as statusTone,
  formatBackupSize as formatSize,
  type BackupRow,
} from "./types";
import CreateBackupDialog from "./CreateBackupDialog";
import RestoreDrillDialog from "./RestoreDrillDialog";

export default function BackupsList() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.backupsView);
  const canManage = access.can(PERMISSIONS.backupsManage);

  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const list = useSuperAdminList<BackupRow>("backups", undefined, canView);
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return list.rows.filter((row) => {
      if (statusFilter && (row.status || "").toLowerCase() !== statusFilter) return false;
      if (needle) {
        const haystack = `${row.filename || ""} ${row.scope || ""} ${row.scope || ""}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [list.rows, statusFilter, search]);

  const [createOpen, setCreateOpen] = useState(false);
  const [drillTarget, setDrillTarget] = useState<BackupRow | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Sao lưu & khôi phục" />
        <AccessDeniedBlock message="Bạn không có quyền xem sao lưu (backups.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<BackupRow>[] = [
    {
      key: "time",
      header: "Thời điểm",
      className: "whitespace-nowrap",
      render: (row) => (
        <div className="text-xs">
          <p>Bắt đầu: {dateTime(row.started_at)}</p>
          {row.finished_at ? <p className={SA_MUTED}>Xong: {dateTime(row.finished_at)}</p> : null}
        </div>
      ),
    },
    {
      key: "file",
      header: "Tệp / phạm vi",
      render: (row) => (
        <div>
          <p className="break-all font-mono text-xs font-semibold">{row.filename || `#${row.id}`}</p>
          <p className={cn("text-xs", SA_MUTED)}>
            Phạm vi: {row.scope || "—"} · Nơi lưu: {row.disk || "—"}
          </p>
          {row.checksum ? <p className={cn("break-all font-mono text-[11px]", SA_MUTED)}>Checksum: {row.checksum}</p> : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Kết quả",
      render: (row) => (
        <div>
          <StatusBadge status={statusTone(row.status)} label={statusLabel(row.status)} />
          {row.error ? <p className="mt-1 max-w-[200px] break-words text-xs text-[var(--sa-danger)]">{row.error}</p> : null}
        </div>
      ),
    },
    {
      key: "size",
      header: "Dung lượng",
      render: (row) => <span className="text-xs tabular-nums">{formatSize(row.size_bytes)}</span>,
    },
    {
      key: "drill",
      header: "Diễn tập khôi phục",
      render: (row) => (
        <div className="text-xs">
          {row.restore_drill_at ? (
            <>
              <p className={SA_MUTED}>Lúc: {dateTime(row.restore_drill_at)}</p>
              {row.restore_duration_ms !== null && row.restore_duration_ms !== undefined ? (
                <p className={SA_MUTED}>Thời gian phục hồi: {row.restore_duration_ms} ms</p>
              ) : null}
              {row.restore_report ? (
                <details className="mt-1">
                  <summary className={cn("cursor-pointer text-[var(--sa-accent)]", SA_FOCUS)}>Xem báo cáo</summary>
                  <pre className="mt-1 max-h-40 max-w-[260px] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--sa-panel-raised)] p-2 text-[11px]">
                    {typeof row.restore_report === "string"
                      ? row.restore_report
                      : JSON.stringify(row.restore_report, null, 2)}
                  </pre>
                </details>
              ) : null}
            </>
          ) : (
            <span className={SA_MUTED}>Chưa diễn tập</span>
          )}
        </div>
      ),
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <button
          type="button"
          onClick={() => setDrillTarget(row)}
          disabled={(row.status || "").toLowerCase() !== "completed" && (row.status || "").toLowerCase() !== "success"}
          title={
            (row.status || "").toLowerCase() !== "completed" && (row.status || "").toLowerCase() !== "success"
              ? "Chỉ diễn tập với bản sao lưu thành công"
              : undefined
          }
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Diễn tập
        </button>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Sao lưu & khôi phục"
        description="Theo dõi thời điểm, phạm vi, kết quả sao lưu và diễn tập khôi phục vào bản sao cô lập. Không ghi đè DB sống."
        actions={
          <>
            {canManage ? (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className={cn(SA_BTN, SA_FOCUS)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo backup
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Notice tone="warning" title="Nguyên tắc an toàn">
        Chỉ diễn tập vào bản sao cô lập; không chạy lệnh khôi phục ghi đè dữ liệu thật. Báo cáo diễn tập ghi thời gian phục hồi, schema, bản ghi mẫu, quan hệ và file; xác nhận cửa hàng khác không bị tác động.
      </Notice>

      <Panel title="Bộ lọc sao lưu">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="backup-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="backup-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tên tệp hoặc phạm vi…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="backup-status" className={SA_LABEL}>Kết quả</label>
            <select
              id="backup-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="completed">Thành công</option>
              <option value="failed">Thất bại</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách bản sao lưu"
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="bản sao lưu"
        emptyMessage="Chưa có bản sao lưu nào."
        minWidth={1080}
      />

      {createOpen ? (
        <CreateBackupDialog
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void list.refetch();
          }}
        />
      ) : null}

      {drillTarget ? (
        <RestoreDrillDialog
          key={`drill-${drillTarget.id}`}
          backup={drillTarget}
          onClose={() => setDrillTarget(null)}
          onDone={() => void list.refetch()}
        />
      ) : null}

      <p className={cn("flex items-center gap-2 text-xs", SA_MUTED)}>
        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
        Kết quả diễn tập được ghi nhận vào nhật ký kiểm toán cùng người thực hiện và thời điểm.
      </p>
    </div>
  );
}
