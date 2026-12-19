import { Loader2, Plus } from "lucide-react";
import type { SitePageSummary } from "@/page-builder/services/site-pages";
import EditPageLink from "./EditPageLink";

export default function LayoutCard({
  title,
  description,
  page,
  creating,
  onCreate,
}: {
  title: string;
  description: string;
  page?: SitePageSummary;
  creating: boolean;
  onCreate: () => void;
}) {
  const href = page ? `/admin/online-store/pages/${page.slug}` : null;

  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[var(--app-card-foreground)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{description}</p>
        </div>
        {page ? (
          <span
            className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ${
              page.has_unpublished_changes
                ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
                : page.published_version
                  ? "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                  : "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
            }`}
          >
            {page.has_unpublished_changes
              ? "Có thay đổi chưa lưu"
              : page.published_version
                ? "Đã xuất bản"
                : "Chưa xuất bản"}
          </span>
        ) : null}
      </div>
      <div className="mt-4">
        {href ? (
          <EditPageLink href={href} label="Mở trình chỉnh sửa" />
        ) : (
          <button
            type="button"
            onClick={onCreate}
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Tạo bố cục
          </button>
        )}
      </div>
    </div>
  );
}
