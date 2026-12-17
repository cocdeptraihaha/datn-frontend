import { Metadata } from "next";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminStoreGate from "@/components/admin/AdminStoreGate";
import AdminAccessBanners from "@/components/admin/AdminAccessBanners";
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
    <AdminStoreGate>
      <div className="admin-shell flex h-screen overflow-hidden bg-[var(--app-canvas)] font-sans text-[var(--app-card-foreground)]">
        <AdminAccessProvider>
          <AdminSidebar />
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <AdminHeader />
            <AdminAccessBanners />
            <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 md:py-6">
              <div className="mx-auto w-full max-w-[1440px] space-y-6">
                {children}
              </div>
            </main>
          </div>
        </AdminAccessProvider>
      </div>
    </AdminStoreGate>
  );
}
