import http from "node:http";
import https from "node:https";
import { cache } from "react";
import { headers } from "next/headers";
import { unwrapData } from "@/lib/apiEnvelope";
import { parseStorefrontTheme, type StorefrontTheme } from "@/lib/storefront-theme";
import type { StorefrontBanner } from "@/page-builder/types";

/**
 * Server-side palette and banner lookup for storefront chrome and commerce routes.
 *
 * The backend exposes a lightweight `GET /api/storefront-theme` that returns
 * `{ data: { theme, banners } }` for the tenant resolved from the request host, so this
 * helper never downloads the home page's blocks and never hardcodes a host.
 *
 * `fetch` is deliberately not used: on this Windows Node runtime it drops the
 * custom `Host` header, so the backend cannot resolve the tenant and answers
 * 404. `node:http`/`node:https` preserve `Host` explicitly (same pattern as
 * `src/page-builder/services/site-pages-server.ts`).
 */
const THEME_TIMEOUT_MS = 800;

type ThemeApiTarget = { baseUrl: string; tenantHost: string };

type JsonResponse = { status: number; body: string };

export type StorefrontThemeAndBanners = {
  theme: StorefrontTheme | null;
  banners: StorefrontBanner[];
};

const themeApiTarget = async (): Promise<ThemeApiTarget | null> => {
  const baseUrl = process.env.BACKEND_API_URL;
  if (!baseUrl) {
    return null;
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";
  const tenantHost = host.split(":")[0];

  // No host means no tenant: never guess one, or a palette could leak across
  // shops. The caller then falls back to the default palette.
  if (!tenantHost) {
    return null;
  }

  return { baseUrl: baseUrl.replace(/\/$/, ""), tenantHost };
};

/** GET with an explicit `Host` header and no caching. */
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
          "Cache-Control": "no-store",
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

    // Bound the lookup so a slow tenant never delays the storefront shell.
    request.setTimeout(THEME_TIMEOUT_MS, () => {
      request.destroy(new Error("storefront theme request timed out"));
    });
    request.on("error", reject);
    request.end();
  });
}

const emptyResult: StorefrontThemeAndBanners = { theme: null, banners: [] };

// `cache` deduplicates the lookup across the layout, page and metadata of the
// same server request. It is request-scoped, so no cross-tenant cache entry can
// survive between shops.
export const getPublishedStorefrontTheme = cache(
  async (): Promise<StorefrontThemeAndBanners> => {
    const target = await themeApiTarget();
    if (!target) {
      return emptyResult;
    }

    try {
      const response = await requestJson(
        `${target.baseUrl}/storefront-theme`,
        target.tenantHost,
      );

      if (response.status < 200 || response.status >= 300) {
        return emptyResult;
      }

      const payload = JSON.parse(response.body) as unknown;
      const data = unwrapData<{ theme?: unknown; banners?: unknown }>(payload);

      const theme = parseStorefrontTheme(data?.theme);
      const rawBanners = Array.isArray(data?.banners) ? data.banners : [];
      const banners: StorefrontBanner[] = rawBanners
        .filter(
          (banner: unknown): banner is StorefrontBanner =>
            typeof banner === "object" &&
            banner !== null &&
            "id" in banner &&
            typeof (banner as Record<string, unknown>).id === "string" &&
            "placement" in banner &&
            typeof (banner as Record<string, unknown>).placement === "string",
        )
        .map((banner) => ({
          ...banner,
          content: (banner as { content?: unknown }).content ?? {},
        }));

      return { theme, banners };
    } catch (error) {
      // A slow or unreachable tenant API must not delay or break the storefront;
      // it just keeps the default palette.
      console.error("[storefront-theme] failed to load the published palette", error);
      return emptyResult;
    }
  },
);
