import type { ReactNode } from "react";
import type { SitePageSummary } from "@/page-builder/services/site-pages";
import PageStatus from "./PageStatus";

export default function DefaultPageCard({
  title,
  description,
  page,
  emptyLabel,
  action,
  error,
}: {
  title: string;
  description: string;
  page?: SitePageSummary;
  emptyLabel: string;
  action: ReactNode;
  error?: string | null;
}) {
  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[var(--app-card-foreground)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{description}</p>
        </div>
        {page ? (
          <div className="flex shrink-0 items-center gap-2 text-xs">
            <PageStatus page={page} />
          </div>
        ) : (
          <span className="shrink-0 rounded-full bg-[var(--app-muted)] px-2 py-1 text-[11px] font-medium text-[var(--app-muted-foreground)]">
            {emptyLabel}
          </span>
        )}
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
