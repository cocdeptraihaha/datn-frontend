"use client";

import { useState } from "react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, Notice } from "@/components/superadmin/ui";
import { backupDateTime as dateTime, type BackupRow, type DrillResult } from "./types";

export default function RestoreDrillDialog({
  backup,
  onClose,
  onDone,
}: {
  backup: BackupRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DrillResult | null>(null);

  const confirmDrill = async () => {
    if (busy) return;
    if (!confirmed) {
      setError("Vui lòng xác nhận chỉ diễn tập vào bản sao cô lập.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await api.post(`${superadminEndpoint("backups", backup.id)}/restore-drill`);
      const loaded = unwrapData<DrillResult | null>(response.data);
      setResult(loaded ?? { report: response.data });
      toast.success("Diễn tập khôi phục hoàn tất trên bản sao cô lập.");
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "backup") ||
        describeMutationError(caught, "Diễn tập khôi phục thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Diễn tập khôi phục vào bản sao cô lập"
      description={`Bản sao lưu #${backup.id} · ${backup.filename || "—"} · ${dateTime(backup.started_at)}`}
      confirmLabel={result ? "Đóng" : "Bắt đầu diễn tập"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => {
        if (result) {
          onClose();
          return;
        }
        void confirmDrill();
      }}
    >
      {result ? (
        <div className="space-y-3">
          <Notice tone="success" title="Diễn tập hoàn tất">
            Thời gian phục hồi: {result.run?.restore_duration_ms ?? "—"} ms. Báo cáo bên dưới cho biết schema, bản ghi mẫu, quan hệ và file trong bản sao cô lập.
          </Notice>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--sa-panel-raised)] p-3 text-[11px]">
            {typeof result.report === "string" ? result.report : JSON.stringify(result.report, null, 2)}
          </pre>
        </div>
      ) : (
        <>
          <div className="space-y-2 rounded-lg bg-[var(--sa-panel-raised)] p-3 text-xs text-[var(--sa-muted)]">
            <p className="font-semibold text-[var(--sa-text)]">Quy trình khôi phục</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>Khôi phục vào bản sao cô lập, không ghi đè DB sống.</li>
              <li>Kiểm tra schema, bản ghi mẫu, quan hệ và file.</li>
              <li>Ghi nhận thời gian phục hồi, mức dữ liệu mất và xác nhận cửa hàng khác không bị tác động.</li>
            </ol>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-4 w-4" />
            <span>Tôi xác nhận chỉ chạy diễn tập trên bản sao cô lập, không thao tác trên dữ liệu thật.</span>
          </label>
        </>
      )}
    </ConfirmDialog>
  );
}
