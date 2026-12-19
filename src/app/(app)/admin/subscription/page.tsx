"use client";

import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useAccessToken } from "@/lib/useAccessToken";
import SubscriptionBillingPanel from "@/features/admin/subscription/SubscriptionBillingPanel";

export default function SubscriptionPage() {
  const access = useAdminAccess();
  const { loading, role, tenantId, tenantName, tenantStatus, canWrite } =
    access;
  const token = useAccessToken();
  const isOwner =
    typeof role === "string" && role.toLowerCase() === "owner";

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">
          Gói cước &amp; thanh toán cửa hàng
        </h1>
        <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
          Theo dõi gói hiệu lực của cửa hàng, hóa đơn sandbox và đối soát thanh
          toán. Dữ liệu được tách theo từng cửa hàng.
        </p>
      </header>

      {loading ? (
        <div className="admin-card p-6" role="status" aria-live="polite">
          <p className="text-sm text-[var(--app-muted-foreground)]">
            Đang kiểm tra quyền truy cập…
          </p>
        </div>
      ) : !isOwner ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-card-foreground)]">
            Chỉ chủ cửa hàng có thể xem gói cước và thanh toán của cửa hàng.
          </p>
        </div>
      ) : !token ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-danger)]">
            Không thể xác thực phiên đăng nhập. Vui lòng đăng nhập lại.
          </p>
        </div>
      ) : !tenantId ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-card-foreground)]">
            Chưa xác định được cửa hàng đang chọn. Hãy chọn cửa hàng trước khi
            xem gói cước.
          </p>
        </div>
      ) : (
        <SubscriptionBillingPanel
          key={tenantId}
          tenantId={tenantId}
          tenantName={tenantName}
          canCreateInvoice={canWrite && tenantStatus !== "suspended"}
        />
      )}
    </section>
  );
}
