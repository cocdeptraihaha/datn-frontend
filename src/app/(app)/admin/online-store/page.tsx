"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Globe, Loader2, RefreshCw } from "lucide-react";
import api, { isTenantHost } from "@/lib/api";

type TenantInfo = {
  tenant?: string;
  tenant_id?: string;
  domain?: string;
};

/**
 * Trả về địa chỉ storefront của cửa hàng hiện tại.
 *
 * - Trên subdomain cửa hàng: chính host hiện tại.
 * - Trên host trung tâm: domain của tenant (lấy từ /tenant-info, request được
 *   interceptor chuyển sang host của cửa hàng).
 */
const getStorefrontUrl = (domain?: string): string | null => {
  if (typeof window === "undefined") return null;

  const port = window.location.port ? `:${window.location.port}` : "";
  const hostname = isTenantHost() ? window.location.hostname : domain;

  if (!hostname) return null;

  return `${window.location.protocol}//${hostname}${port}/`;
};

export default function OnlineStorePage() {
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const res = await api.get<TenantInfo>("/tenant-info");
        if (active) setTenant(res.data);
      } catch {
        if (active) setTenant(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  const storefrontUrl = getStorefrontUrl(tenant?.domain);
  const storeName = tenant?.tenant ?? tenant?.tenant_id ?? "Cửa hàng";

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Cửa hàng trực tuyến
          </h1>
          <p className="mt-2 text-base text-slate-600">
            Xem trước giao diện cửa hàng mà khách hàng nhìn thấy.
          </p>
        </div>
        {storefrontUrl && (
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            Xem trước cửa hàng
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </header>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50">
              <Globe className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Giao diện mặc định
              </p>
              <p className="text-xs text-slate-500">
                {storeName}
                {storefrontUrl ? ` · ${storefrontUrl}` : ""}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Đang hoạt động
          </span>
        </div>

        <div className="p-4 sm:p-6">
          {loading ? (
            <div className="flex h-[520px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : storefrontUrl ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <iframe
                key={previewKey}
                src={storefrontUrl}
                title={`Xem trước cửa hàng ${storeName}`}
                className="h-[560px] w-full"
              />
            </div>
          ) : (
            <div className="flex h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-slate-500">
              <Globe className="h-8 w-8 text-slate-300" />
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
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                <RefreshCw className="h-4 w-4" />
                Tải lại bản xem trước
              </button>
              <a
                href={storefrontUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700"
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
