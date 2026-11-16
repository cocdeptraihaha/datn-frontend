import http from "node:http";
import https from "node:https";
import { cache } from "react";
import { headers } from "next/headers";
import type { PublicSitePage } from "@/page-builder/types";

type ApiTarget = {
  baseUrl: string;
  tenantHost?: string;
};

/**
 * Public storefront pages are fetched directly from the tenant API.
 * The tenant is resolved by the backend from the request host.
 *
 * In local development Node does not resolve `*.localhost`, so the request
 * goes to 127.0.0.1 with the tenant hostname preserved in the Host header.
 * `BACKEND_API_URL` takes precedence for deployments with a reachable API host.
 */
async function tenantApiTarget(): Promise<ApiTarget> {
  const configured = process.env.BACKEND_API_URL;
  if (configured) {
    return { baseUrl: configured.replace(/\/$/, "") };
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost";
  const scheme = process.env.BACKEND_API_SCHEME ?? "http";
  const port = process.env.BACKEND_API_PORT ?? "8000";

  return {
    baseUrl: `${scheme}://127.0.0.1:${port}/api`,
    tenantHost: host.split(":")[0],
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

// `cache` deduplicates the page + metadata fetch within one server request.
export const getPublishedSitePage = cache(async (slug: string): Promise<PublicSitePage | null> => {
  try {
    const target = await tenantApiTarget();
    const url = `${target.baseUrl}/site-pages/${encodeURIComponent(slug)}`;
    const response = target.tenantHost
      ? await requestJson(url, target.tenantHost)
      : await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } }).then(
          async (result) => ({ status: result.status, body: await result.text() }),
        );

    if (response.status < 200 || response.status >= 300) {
      return null;
    }

    const payload = JSON.parse(response.body) as { page?: PublicSitePage };

    return payload.page ?? null;
  } catch {
    // A missing/unreachable tenant API must not break the storefront shell.
    return null;
  }
});
