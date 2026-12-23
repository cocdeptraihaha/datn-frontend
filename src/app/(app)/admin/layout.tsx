import MaintenanceGate from "@/components/MaintenanceGate";
import { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import AdminStoreGate from "@/components/admin/AdminStoreGate";
import AdminSessionGuard from "@/components/admin/AdminSessionGuard";
import { AdminAccessProvider } from "@/components/admin/AdminAccessProvider";

export const metadata: Metadata = {
  title: "Admin Portal - Tenantify",
  description: "Trang quản trị cửa hàng thương mại điện tử Multi-Tenant",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MaintenanceGate scope="merchant_admin">
      <AdminSessionGuard />
      <AdminStoreGate>
        <AdminAccessProvider>
          <AdminShell>{children}</AdminShell>
        </AdminAccessProvider>
      </AdminStoreGate>
    </MaintenanceGate>
  );
}
