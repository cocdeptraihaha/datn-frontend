"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  ApiUnavailableBlock,
  ErrorBlock,
  LoadingBlock,
  Modal,
  Notice,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { templateDateTime as dateTime, type TemplateDetail, type TemplateItem, type TemplateVersion } from "./types";
import RestoreTemplateVersionDialog from "./RestoreTemplateVersionDialog";

export default function TemplateVersionsDialog({
  template,
  canManage,
  onClose,
  onRestored,
}: {
  template: TemplateItem;
  canManage: boolean;
  onClose: () => void;
  onRestored: () => void;
}) {
  const [restoreTarget, setRestoreTarget] = useState<TemplateVersion | null>(null);
  const detailQuery = useQuery({
    queryKey: ["superadmin", "templates", "detail", String(template.id)],
    queryFn: async () =>
      unwrapData<TemplateDetail | null>(
        (await api.get(superadminEndpoint("templates", template.id))).data,
      ) ?? null,
  });
  const versions = detailQuery.data?.versions ?? [];

  return (
    <>
      <Modal
        title={`Phiên bản mẫu: ${template.name || template.id}`}
        description="Khôi phục phiên bản trước; bản hiện tại vẫn giữ trong lịch sử (tạo phiên bản mới)."
        onClose={() => {
          setRestoreTarget(null);
          onClose();
        }}
        wide
      >
        {detailQuery.isLoading ? (
          <LoadingBlock label="Đang tải phiên bản…" />
        ) : detailQuery.isError ? (
          isApiUnavailable(detailQuery.error) ? (
            <ApiUnavailableBlock
              endpoint={`GET /superadmin/templates/${template.id}`}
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
                      onClick={() => setRestoreTarget(version)}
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

      {restoreTarget ? (
        <RestoreTemplateVersionDialog
          key={`restore-${restoreTarget.version}`}
          templateId={template.id}
          version={restoreTarget}
          onClose={() => setRestoreTarget(null)}
          onDone={() => {
            setRestoreTarget(null);
            void detailQuery.refetch();
            onRestored();
          }}
        />
      ) : null}
    </>
  );
}
