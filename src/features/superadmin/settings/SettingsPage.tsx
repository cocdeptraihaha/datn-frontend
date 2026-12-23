"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { History, RefreshCw, RotateCcw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  isApiUnavailable,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  ResourceTable,
  RetryButton,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  historyValue,
  settingLabel,
  settingsDateTime as dateTime,
  type SettingsHistory,
  type SettingsPayload,
} from "./types";
import SettingsEditor from "./SettingsEditor";
import RestoreSettingsDialog from "./RestoreSettingsDialog";

export default function SettingsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.settingsView);
  const canManage = access.can(PERMISSIONS.settingsManage);

  const settingsQuery = useQuery({
    queryKey: ["superadmin", "settings"],
    queryFn: async () => unwrapData<SettingsPayload | null>((await api.get("/superadmin/settings")).data) ?? null,
    enabled: canView,
  });

  const historyList = useSuperAdminList<SettingsHistory>("settings/history", undefined, canView);

  const [restoreTarget, setRestoreTarget] = useState<SettingsHistory | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Cài đặt nền tảng" />
        <AccessDeniedBlock message="Bạn không có quyền xem cài đặt nền tảng (settings.view)." />
      </div>
    );
  }

  const historyColumns: ResourceColumn<SettingsHistory>[] = [
    {
      key: "time",
      header: "Thời điểm",
      className: "whitespace-nowrap",
      render: (entry) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(entry.created_at)}</span>,
    },
    {
      key: "key",
      header: "Cấu hình",
      render: (entry) => (
        <div>
          <p className="text-xs font-semibold">{settingLabel(entry.key)}</p>
          {entry.reason ? <p className={cn("text-xs", SA_MUTED)}>Lý do: {entry.reason}</p> : null}
        </div>
      ),
    },
    {
      key: "values",
      header: "Trước → Sau",
      render: (entry) => (
        <div className="max-w-[360px] break-words text-xs">
          <p className={SA_MUTED}>Trước: {entry.is_secret ? "********" : historyValue(entry.key, entry.old_value) || "—"}</p>
          <p>Sau: {entry.is_secret ? "********" : historyValue(entry.key, entry.new_value) || "—"}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Người thực hiện",
      render: (entry) => (
        <span className="text-xs">{entry.actor_name?.trim() || (entry.actor_id !== null && entry.actor_id !== undefined ? `#${entry.actor_id}` : "Hệ thống")}</span>
      ),
    },
  ];
  if (canManage) {
    historyColumns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (entry) => (
        <button
          type="button"
          onClick={() => setRestoreTarget(entry)}
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Khôi phục
        </button>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Cài đặt nền tảng"
        description="Quản lý email hỗ trợ, thông báo bảo trì, lịch sử thay đổi và khôi phục cài đặt."
        actions={
          <button
            type="button"
            onClick={() => {
              void settingsQuery.refetch();
              void historyList.refetch();
            }}
            disabled={settingsQuery.isFetching || historyList.isFetching}
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            <RefreshCw className={cn("h-4 w-4", (settingsQuery.isFetching || historyList.isFetching) && "motion-safe:animate-spin")} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      {settingsQuery.isLoading ? (
        <LoadingBlock label="Đang tải cấu hình nền tảng…" />
      ) : settingsQuery.isError ? (
        <div className="space-y-3">
          {isApiUnavailable(settingsQuery.error) ? (
            <ApiUnavailableBlock endpoint="GET /superadmin/settings" onRetry={() => void settingsQuery.refetch()} retrying={settingsQuery.isFetching} />
          ) : (
            <ErrorBlock error={settingsQuery.error} onRetry={() => void settingsQuery.refetch()} retrying={settingsQuery.isFetching} />
          )}
          <RetryButton onClick={() => void settingsQuery.refetch()} busy={settingsQuery.isFetching} />
        </div>
      ) : !settingsQuery.data ? (
        <EmptyBlock>API chưa trả dữ liệu cấu hình.</EmptyBlock>
      ) : (
        <SettingsEditor
          key={JSON.stringify(settingsQuery.data)}
          initial={settingsQuery.data}
          canManage={canManage}
          onSaved={() => {
            void historyList.refetch();
            void settingsQuery.refetch();
          }}
        />
      )}

      <Panel title="Lịch sử thay đổi cấu hình" actions={<History className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
        <ResourceTable
          label="Lịch sử thay đổi cài đặt nền tảng"
          rows={historyList.rows}
          columns={historyColumns}
          rowKey={(entry) => entry.id}
          loading={historyList.isLoading}
          error={historyList.isError ? historyList.error : null}
          isFetching={historyList.isFetching}
          onRetry={() => void historyList.refetch()}
          itemLabel="bản ghi"
          emptyMessage="Chưa có lịch sử thay đổi cấu hình."
          minWidth={820}
        />
      </Panel>

      {restoreTarget ? (
        <RestoreSettingsDialog
          key={`restore-${restoreTarget.id}`}
          entry={restoreTarget}
          onClose={() => setRestoreTarget(null)}
          onDone={() => {
            setRestoreTarget(null);
            void settingsQuery.refetch();
            void historyList.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
