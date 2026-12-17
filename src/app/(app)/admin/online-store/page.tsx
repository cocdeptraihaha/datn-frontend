"use client";

import { useState } from "react";
import { ExternalLink, Globe, Loader2, RefreshCw } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

/**
 * Trả về địa chỉ storefront của cửa hàng hiện tại từ domain tenant.
 */
const getStorefrontUrl = (domain?: string | null): string | null => {
  if (typeof window === "undefined" || !domain) return null;

  const port = window.location.port ? `:${window.location.port}` : "";

  return `${window.location.protocol}//${domain}${port}/`;
};

export default function OnlineStorePage() {
  const { tenantName, domain, loading } = useAdminAccess();
  const [previewKey, setPreviewKey] = useState(0);

  const storefrontUrl = getStorefrontUrl(domain);
  const storeName = tenantName ?? "Cửa hàng";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Cửa hàng trực tuyến
          </h1>
          <p className="mt-2 text-base text-[var(--app-muted-foreground)]">
            Xem trước giao diện cửa hàng mà khách hàng nhìn thấy.
          </p>
        </div>
        {storefrontUrl && (
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2.5 text-sm font-medium text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2"
          >
            Xem trước cửa hàng
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </header>

      <section className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--app-border)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--app-accent)]">
              <Globe className="h-5 w-5 text-[var(--app-accent-foreground)]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
                Giao diện mặc định
              </p>
              <p className="text-xs text-[var(--app-muted-foreground)]">
                {storeName}
                {storefrontUrl ? ` · ${storefrontUrl}` : ""}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent)] px-2.5 py-1 text-xs font-medium text-[var(--app-accent-foreground)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-primary)]" />
            Đang hoạt động
          </span>
        </div>

        <div className="p-4 sm:p-6">
          {loading ? (
            <div className="flex h-[520px] items-center justify-center rounded-lg border border-dashed border-[var(--app-border)] bg-[var(--app-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--app-muted-foreground)]" />
            </div>
          ) : storefrontUrl ? (
            <div className="overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-card)]">
              <iframe
                key={previewKey}
                src={storefrontUrl}
                title={`Xem trước cửa hàng ${storeName}`}
                className="h-[560px] w-full"
              />
            </div>
          ) : (
            <div className="flex h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]">
              <Globe className="h-8 w-8 text-[var(--app-muted-foreground)]" />
              <p className="mt-3 text-sm">
                Chưa xác định được địa chỉ cửa hàng.
              </p>
            </div>
          )}

          {storefrontUrl && (
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setPreviewKey((key) => key + 1)}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--app-input)] px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2"
              >
                <RefreshCw className="h-4 w-4" />
                Tải lại bản xem trước
              </button>
              <a
                href={storefrontUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
              >
                Mở trong tab mới
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
