"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminAccessBanners from "@/components/admin/AdminAccessBanners";
import PlatformAnnouncementBanner from "@/components/admin/PlatformAnnouncementBanner";
import RenewalReminderBanner from "@/components/admin/RenewalReminderBanner";
import MerchantAiAssistant from "@/features/ai/admin/MerchantAiAssistant";
import { cn } from "@/lib/utils";

const PAGE_EDITOR_ROUTE = /^\/admin\/online-store\/pages\/[^/]+$/;

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const normalizedPathname = (pathname ?? "").replace(/\/+$/, "") || "/";
  const isPageEditor = PAGE_EDITOR_ROUTE.test(normalizedPathname);
  const isSubscriptionRoute =
    normalizedPathname === "/admin/subscription" ||
    normalizedPathname.startsWith("/admin/subscription/");
  const [sidebarState, setSidebarState] = useState({
    pathType: isPageEditor,
    collapsed: isPageEditor,
  });
  const sidebarCollapsed =
    sidebarState.pathType === isPageEditor ? sidebarState.collapsed : isPageEditor;

  const toggleSidebar = () => {
    setSidebarState({ pathType: isPageEditor, collapsed: !sidebarCollapsed });
  };

  return (
    <div
      className={cn(
        "admin-shell flex overflow-hidden bg-[var(--app-canvas)] font-sans text-[var(--app-card-foreground)]",
        isPageEditor ? "h-dvh w-full" : "h-screen",
        isPageEditor &&
          !sidebarCollapsed &&
          "[&_.puck-editor-surface]:w-auto [&_.puck-editor-surface]:left-[76px] lg:[&_.puck-editor-surface]:left-[264px]",
      )}
    >
      <div className="relative z-50 flex h-full shrink-0">
        <div
          id="admin-sidebar"
          className={cn(
            "flex h-full overflow-hidden",
            sidebarCollapsed ? "w-0" : "w-[76px] lg:w-[264px]",
          )}
          aria-hidden={sidebarCollapsed ? true : undefined}
          inert={sidebarCollapsed ? true : undefined}
        >
          <AdminSidebar />
        </div>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Mở thanh điều hướng" : "Thu gọn thanh điều hướng"}
          aria-expanded={!sidebarCollapsed}
          aria-controls="admin-sidebar"
          title={sidebarCollapsed ? "Mở thanh điều hướng" : "Thu gọn thanh điều hướng"}
          className={cn(
            "absolute top-1/2 z-50 flex -translate-y-1/2 items-center justify-center border border-[var(--app-border)] bg-[var(--app-sidebar)] text-[var(--app-sidebar-muted)] shadow-sm transition-colors hover:bg-[var(--app-muted)] hover:text-[var(--app-sidebar-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]",
            sidebarCollapsed
              ? "left-0 h-10 w-5 rounded-r-lg border-l-0"
              : "right-0 h-6 w-6 translate-x-1/2 rounded-full",
          )}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {!isPageEditor ? (
          <>
            <AdminHeader />
            <AdminAccessBanners />
            <PlatformAnnouncementBanner />
            {!isSubscriptionRoute ? <RenewalReminderBanner /> : null}
          </>
        ) : null}
        <main
          className={cn(
            isPageEditor
              ? "relative min-h-0 flex-1 overflow-hidden"
              : "flex-1 overflow-y-auto px-4 pb-20 pt-5 sm:px-6 md:pb-24 md:pt-6",
          )}
        >
          <div
            className={cn(
              isPageEditor ? "h-full" : "mx-auto w-full max-w-[1440px] space-y-6",
            )}
          >
            {children}
          </div>
        </main>
      </div>
      <MerchantAiAssistant hidden={isPageEditor} />
    </div>
  );
}
