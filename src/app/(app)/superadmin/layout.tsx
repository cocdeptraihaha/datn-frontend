import { Metadata } from "next";
import SuperAdminSidebar from "@/components/superadmin/SuperAdminSidebar";
import SuperAdminHeader from "@/components/superadmin/SuperAdminHeader";
import styles from "@/components/superadmin/superadmin-shell.module.css";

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
    <div className={styles.shell}>
      <SuperAdminSidebar />
      <div className={styles.body}>
        <SuperAdminHeader />
        <main className={styles.main}>
          <div className={styles.content}>{children}</div>
        </main>
      </div>
    </div>
  );
}
