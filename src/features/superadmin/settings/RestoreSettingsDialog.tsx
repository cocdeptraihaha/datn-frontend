"use client";

import { toast } from "sonner";
import api from "@/lib/api";
import SettingsConfirmDialog from "./SettingsConfirmDialog";
import { historyValue, SETTINGS_KEY_MAINTENANCE, settingLabel, settingsDateTime, type SettingsHistory } from "./types";

export default function RestoreSettingsDialog({ entry, onClose, onDone }: {
  entry: SettingsHistory; onClose: () => void; onDone: () => void;
}) {
  const maintenance = entry.key === SETTINGS_KEY_MAINTENANCE;
  const confirmRestore = async (password: string) => {
    const url = `/superadmin/settings/history/${encodeURIComponent(String(entry.id))}/restore`;
    if (maintenance) await api.post(url, { current_password: password });
    else await api.post(url);
    toast.success("Đã khôi phục cấu hình từ lịch sử.");
    onDone();
  };
  return (
    <SettingsConfirmDialog title="Khôi phục cấu hình"
      description={`Khôi phục “${settingLabel(entry.key)}” về trước thay đổi lúc ${settingsDateTime(entry.created_at)}?`}
      confirmLabel="Khôi phục" verifyPassword={maintenance} onClose={onClose} onConfirm={confirmRestore}>
      {maintenance && <p className="break-words text-sm">Giá trị khôi phục: {historyValue(entry.key, entry.old_value)}</p>}
    </SettingsConfirmDialog>
  );
}
