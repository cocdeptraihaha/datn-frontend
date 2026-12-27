"use client";

import { supportContactAddress, supportMailto } from "@/lib/support-contact";
import { AlertTriangle, Mail } from "lucide-react";
import { useStorefrontSuspension } from "./useStorefrontSuspension";

const formatDateTime = (value?: string | null): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function StorefrontSuspensionBanner() {
  const { openForSales, suspended, notice } = useStorefrontSuspension();

  if (openForSales) return null;

  const message = notice?.message || "Cửa hàng tạm dừng nhận đơn mới. Vui lòng quay lại sau.";
  const reason = suspended ? notice?.reason?.trim() : null;
  const supportEmail = supportContactAddress(notice?.support_email);
  const reopenAt = suspended ? formatDateTime(notice?.suspension_until) : null;

  return (
    <div
      role="alert"
      data-testid="storefront-suspension-banner"
      className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 sm:px-6"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-1 text-sm">
          <p className="font-semibold">{message}</p>
          {reason ? (
            <p className="text-xs text-amber-900">
              Lý do tạm dừng: <span className="font-medium">{reason}</span>
            </p>
          ) : null}
          {reopenAt ? (
            <p className="text-xs text-amber-900">Dự kiến mở lại: {reopenAt}</p>
          ) : null}
          <p className="text-xs text-amber-900">
            {suspended
              ? "Các thao tác thêm vào giỏ và thanh toán đang tạm khóa; dữ liệu đơn cũ vẫn được giữ nguyên."
              : "Bạn vẫn có thể giảm hoặc xóa sản phẩm trong giỏ và theo dõi đơn đã đặt."}
            {supportEmail ? (
              <>
                {" "}Liên hệ hỗ trợ:{" "}
                <a
                  href={supportMailto(supportEmail)}
                  className="inline-flex items-center gap-1 font-semibold underline"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  {supportEmail}
                </a>
              </>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  );
}
