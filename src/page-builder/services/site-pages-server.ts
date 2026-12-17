import http from "node:http";
import https from "node:https";
import { cache } from "react";
import { headers } from "next/headers";
import type { PublicSitePage } from "@/page-builder/types";

export { isUsableLayoutPage } from "@/page-builder/layout-page";

type ApiTarget = {
  baseUrl: string;
  tenantHost?: string;
};

/**
 * Public storefront pages are fetched directly from the tenant API.
 * The tenant is resolved by the backend from the request host, so the
 * storefront hostname is preserved in the Host header.
 *
 * The backend origin comes from `BACKEND_API_URL` (no hardcoded host).
 */
async function tenantApiTarget(): Promise<ApiTarget | null> {
  const configured = process.env.BACKEND_API_URL;
  if (!configured) {
    return null;
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";

  return {
    baseUrl: configured.replace(/\/$/, ""),
    tenantHost: host.split(":")[0] || undefined,
  };
}

type JsonResponse = {
  status: number;
  body: string;
};

function requestJson(url: string, tenantHost: string): Promise<JsonResponse> {
  const target = new URL(url);
  const transport = target.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = transport.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (target.protocol === "https:" ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method: "GET",
        headers: {
          Host: tenantHost,
          Accept: "application/json",
        },
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
      },
    );

    request.on("error", reject);
    request.end();
  });
}

async function fetchPublicJson<T>(
  target: ApiTarget,
  path: string,
): Promise<T | null> {
  const url = `${target.baseUrl}${path}`;
  const response = target.tenantHost
    ? await requestJson(url, target.tenantHost)
    : await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } }).then(
        async (result) => ({ status: result.status, body: await result.text() }),
      );

  if (response.status < 200 || response.status >= 300) {
    return null;
  }

  const payload = JSON.parse(response.body) as { data?: T };
  return payload.data ?? null;
}

// `cache` deduplicates the page + metadata fetch within one server request.
export const getPublishedSitePage = cache(async (slug: string): Promise<PublicSitePage | null> => {
  try {
    const target = await tenantApiTarget();
    if (!target) {
      return null;
    }

    return await fetchPublicJson<PublicSitePage>(
      target,
      `/site-pages/${encodeURIComponent(slug)}`,
    );
  } catch {
    // A missing/unreachable tenant API must not break the storefront shell.
    return null;
  }
});

/**
 * Published product layout for a product identifier (id or slug), with the
 * backend resolving product > category > shop > null. The tenant is resolved
 * from the request host, exactly like the public product endpoint.
 */
export const getPublishedProductLayout = cache(
  async (identifier: string): Promise<PublicSitePage | null> => {
    try {
      const target = await tenantApiTarget();
      if (!target) {
        return null;
      }

      return await fetchPublicJson<PublicSitePage>(
        target,
        `/product-layout/${encodeURIComponent(identifier)}`,
      );
    } catch {
      return null;
    }
  },
);
