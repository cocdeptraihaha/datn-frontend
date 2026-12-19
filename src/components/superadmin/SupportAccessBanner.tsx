"use client";

import { useState } from "react";
import { LifeBuoy, LogOut, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { SA_BTN_SECONDARY } from "@/components/superadmin/ui";

const formatExpiry = (value?: string | null): string => {
  if (!value) return "Không giới hạn";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Không rõ";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function SupportAccessBanner() {
  const { supportAccess, clearSupportAccess } = useSuperAdminAccess();
  const [busy, setBusy] = useState(false);

  if (!supportAccess) return null;

  const sessionId = supportAccess.id;
  const tenantLabel =
    supportAccess.tenant_name?.trim() || supportAccess.tenant_id?.trim() || "cửa hàng không rõ";

  const handleExit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`${superadminEndpoint("support-access", sessionId)}/end`);
      toast.success("Đã thoát phiên truy cập hỗ trợ.");
      clearSupportAccess(sessionId);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || "Không thể thoát phiên truy cập hỗ trợ.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-2">
        <LifeBuoy className="h-4 w-4 shrink-0 text-[var(--sa-warning)]" aria-hidden="true" />
        <p className="min-w-0 text-[var(--sa-text)]">
          Đang truy cập hỗ trợ dưới danh nghĩa{" "}
          <strong className="font-semibold">{tenantLabel}</strong>
          <span className="text-[var(--sa-muted)]">
            {" "}
            · {supportAccess.mode === "read_write" ? "Đọc/ghi" : "Chỉ đọc"}
            {supportAccess.reason ? ` · Lý do: ${supportAccess.reason}` : ""}
            {` · Hết hạn: ${formatExpiry(supportAccess.expires_at)}`}
          </span>
        </p>
      </div>
      <button
        type="button"
        onClick={() => void handleExit()}
        disabled={busy}
        className={`${SA_BTN_SECONDARY} min-h-9 border-[color:var(--sa-warning)] px-3`}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="h-4 w-4" aria-hidden="true" />
        )}
        Thoát hỗ trợ
      </button>
    </div>
  );
}
