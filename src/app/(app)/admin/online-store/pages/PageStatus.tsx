import type { SitePageSummary } from "@/page-builder/services/site-pages";

export default function PageStatus({ page }: { page: SitePageSummary }) {
  if (page.has_unpublished_changes) {
    return (
      <span
        title="Có thay đổi chưa xuất bản"
        aria-label="Có thay đổi chưa xuất bản"
        className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--app-warning-bg)] px-2 text-sm font-bold text-[var(--app-warning)]"
      >
        !
      </span>
    );
  }

  return (
    <>
      <span className="rounded-full bg-[var(--app-muted)] px-2 py-1 text-[var(--app-muted-foreground)]">Nháp</span>
      {page.published_version ? (
        <span className="rounded-full bg-[var(--app-accent)] px-2 py-1 text-[var(--app-accent-foreground)]">
          Đã xuất bản
        </span>
      ) : (
        <span className="rounded-full bg-[var(--app-warning-bg)] px-2 py-1 text-[var(--app-warning)]">
          Chưa xuất bản
        </span>
      )}
    </>
  );
}
