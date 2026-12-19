"use client";

import dynamic from "next/dynamic";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

const PageEditor = dynamic(() => import("@/page-builder/editor/PageEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-16 text-sm text-[var(--app-muted-foreground)]">
      Đang tải trình soạn thảo...
    </div>
  ),
});

export default function PageEditorLoader({ slug }: { slug: string }) {
  const { tenantName } = useAdminAccess();
  return <PageEditor key={slug} slug={slug} storeName={tenantName ?? undefined} />;
}
