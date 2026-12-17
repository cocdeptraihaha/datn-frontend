"use client";

import dynamic from "next/dynamic";

// Puck is a large editor bundle; load it only when the editor route mounts.
const PageEditor = dynamic(() => import("@/page-builder/editor/PageEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-16 text-sm text-[var(--app-muted-foreground)]">
      Đang tải trình soạn thảo...
    </div>
  ),
});

export default function PageEditorLoader({ slug }: { slug: string }) {
  return <PageEditor key={slug} slug={slug} />;
}
