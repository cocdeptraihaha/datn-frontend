"use client";

import { supportContactAddress, supportMailto } from "@/lib/support-contact";
import { Lock, Mail, ShieldAlert } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export default function AdminAccessBanners() {
  const access = useAdminAccess();
  const supportEmail = supportContactAddress(access.supportEmail);
  const suspended = access.tenantStatus === "suspended";

  if (!suspended) return null;

  return (
    <div
      role="alert"
      className="border-b border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-2 text-sm text-[var(--app-danger)] sm:px-6"
    >
      <div className="flex items-start gap-2">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">
            Cửa hàng đang tạm khóa — chặn ghi từ merchant
            {!access.canWrite ? " (chỉ đọc)" : ""}
          </p>
          <p className="text-xs text-[var(--app-danger)]">
            Lý do: {access.suspensionReason || "Tạm dừng bởi quản trị viên."}
            {access.suspendedAt ? ` · Từ ${dateTime(access.suspendedAt)}` : ""}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-danger)]">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Dữ liệu và lịch sử vẫn được giữ nguyên. Vui lòng liên hệ hỗ trợ nền tảng:
            {supportEmail ? (
              <a
                href={supportMailto(supportEmail)}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {supportEmail}
              </a>
            ) : (
              <span>không có email hỗ trợ trong cấu hình.</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
