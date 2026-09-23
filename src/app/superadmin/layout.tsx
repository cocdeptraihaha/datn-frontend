import { Metadata } from "next";
import SuperAdminSidebar from "@/components/superadmin/SuperAdminSidebar";
import SuperAdminHeader from "@/components/superadmin/SuperAdminHeader";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "Super Admin HQ - SaaS Platform Portal",
  description: "Trang quản trị toàn bộ hệ thống SaaS Multi-Tenant",
};

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      <SuperAdminSidebar />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <SuperAdminHeader />
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="max-w-7xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
      <Toaster richColors position="top-right" />
    </div>
  );
}
