import { Metadata } from "next";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminStoreGate from "@/components/admin/AdminStoreGate";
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
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      <AdminAccessProvider>
        <AdminSidebar />
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <AdminHeader />
          <main className="flex-1 overflow-y-auto p-6 md:p-8">
            <div className="max-w-7xl mx-auto space-y-6">
              <AdminStoreGate>{children}</AdminStoreGate>
            </div>
          </main>
        </div>
      </AdminAccessProvider>
    </div>
  );
}
