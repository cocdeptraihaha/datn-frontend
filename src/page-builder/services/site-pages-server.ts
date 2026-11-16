import { cache } from "react";
import { headers } from "next/headers";
import type { PublicSitePage } from "@/page-builder/types";

/**
 * Public storefront pages are fetched directly from the tenant API.
 * The tenant is resolved by the backend from the request host, so the
 * server-side call must keep the tenant hostname.
 */
async function tenantApiBaseUrl(): Promise<string> {
  const configured = process.env.BACKEND_API_URL;
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  // shortcut: derives the API host from the tenant hostname + port 8000;
  // set BACKEND_API_URL (or scheme/port) when the deployment layout differs.
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost";
  const hostname = host.split(":")[0];
  const scheme = process.env.BACKEND_API_SCHEME ?? "http";
  const port = process.env.BACKEND_API_PORT ?? "8000";

  return `${scheme}://${hostname}:${port}/api`;
}

// `cache` deduplicates the page + metadata fetch within one server request.
export const getPublishedSitePage = cache(async (slug: string): Promise<PublicSitePage | null> => {
  try {
    const baseUrl = await tenantApiBaseUrl();
    const response = await fetch(`${baseUrl}/site-pages/${encodeURIComponent(slug)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as { page?: PublicSitePage };

    return payload.page ?? null;
  } catch {
    // A missing/unreachable tenant API must not break the storefront shell.
    return null;
  }
});
