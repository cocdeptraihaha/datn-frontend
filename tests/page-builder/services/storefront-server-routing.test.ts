// @vitest-environment node

import { createServer, type Server } from "node:http";
import { headers } from "next/headers";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme-server";
import { getPublishedProductLayout, getPublishedSitePage } from "@/page-builder/services/site-pages-server";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

const tenantHost = "qa-fashion.example.test";
const hero = "Phong cách được kể qua từng lựa chọn";
const fashionPage = {
  title: "Trang chủ",
  published_data: {
    root: { props: {} },
    content: [{ type: "Hero", props: { id: "fashion-hero", title: hero } }],
  },
};
const fashionTheme = { primary: "#9f1239", accent: "#a16207" };

let server: Server;
let apiHost: string;

beforeAll(async () => {
  // Model the central VPS API: its own Host selects the upstream, and the
  // existing tenant header independently selects which storefront to read.
  server = createServer((request, response) => {
    if (request.headers.host !== apiHost || request.headers["x-tenant-host"] !== tenantHost) {
      response.writeHead(404, { "Content-Type": "text/html" }).end("Not found");
      return;
    }
    const data =
      request.url === "/api/site-pages/home" || request.url === "/api/product-layout/sku-1"
        ? fashionPage
        : request.url === "/api/storefront-theme"
          ? { theme: fashionTheme, banners: [] }
          : null;
    response.writeHead(data ? 200 : 404, { "Content-Type": "application/json" })
      .end(JSON.stringify({ data }));
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test API did not listen");
  apiHost = `127.0.0.1:${address.port}`;
});

beforeEach(() => {
  vi.stubEnv("BACKEND_API_URL", `http://${apiHost}/api`);
  vi.mocked(headers).mockResolvedValue(
    new Headers({ host: "app.example.test", "x-forwarded-host": `${tenantHost}:443` }),
  );
});

afterEach(() => vi.unstubAllEnvs());

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe("storefront server tenant routing", () => {
  it("loads the published home and product layout via the central API", async () => {
    expect(await getPublishedSitePage("home")).toEqual(fashionPage);
    expect(await getPublishedProductLayout("sku-1")).toEqual(fashionPage);
  });

  it("loads the published palette via the central API", async () => {
    expect(await getPublishedStorefrontTheme()).toEqual({ theme: fashionTheme, banners: [] });
  });
});
