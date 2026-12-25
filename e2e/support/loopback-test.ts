import { test as base, type APIResponse } from "@playwright/test";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
export * from "@playwright/test";

const enabled = process.env.E2E_LOOPBACK_API_BRIDGE === "1";

function fixturePort(): string {
  const port = process.env.E2E_API_PORT ?? "";
  if (!/^\d{4,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
    throw new Error("Loopback API bridge requires the dedicated E2E API port.");
  }
  const root = process.env.E2E_RUN_ROOT?.trim();
  if (!root) throw new Error("Loopback API bridge requires npm run test:e2e.");
  const actualRoot = realpathSync(resolve(root));
  if (dirname(actualRoot) !== realpathSync(tmpdir()) || !basename(actualRoot).startsWith("datn-e2e-")) {
    throw new Error("Loopback API bridge requires an isolated temporary E2E directory.");
  }
  const demoData = realpathSync(join(actualRoot, "demo-data"));
  const marker = JSON.parse(readFileSync(join(demoData, ".datn-demo-platform.json"), "utf8")) as { format?: unknown; version?: unknown; profiles?: unknown };
  if (
    dirname(demoData) !== actualRoot ||
    marker.format !== "datn-demo-platform" || marker.version !== 1 ||
    JSON.stringify(marker.profiles) !== JSON.stringify(["bep-nha", "goc-so"]) ||
    dirname(realpathSync(join(demoData, "central.sqlite"))) !== demoData
  ) {
    throw new Error("Loopback API bridge requires the synthetic SQLite fixture.");
  }
  return port;
}

function isVerifiedFixture(url: URL, port: string): boolean {
  return url.protocol === "http:" && url.port === port &&
    (url.hostname === "127.0.0.1" || url.hostname === "localhost" || /^[a-z0-9-]+\.localhost$/i.test(url.hostname)) &&
    url.pathname.startsWith("/api/") && !url.username && !url.password;
}

const bridgedTest = base.extend<{ loopbackBridge: void }>({
  loopbackBridge: [async ({ context }, use, testInfo) => {
    const apiPort = fixturePort();
    const auditFile = testInfo.outputPath("loopback-api-audit.jsonl");
    mkdirSync(dirname(auditFile), { recursive: true });
    await context.route((url) => url.pathname.startsWith("/api/"), async (route) => {
      const req = route.request();
      const original = new URL(req.url());
      if (!isVerifiedFixture(original, apiPort)) {
        await route.abort("blockedbyclient");
        return;
      }
      const upstream = new URL(original);
      upstream.hostname = "127.0.0.1";
      const h = await req.allHeaders();
      const headers = { ...h, host: original.host };
      // Preserve request method/body and end-to-end headers. No retry, redirect
      // following, credentials in audit, or synthetic backend response.
      const meta = {
        at: new Date().toISOString(),
        method: req.method(),
        path: original.pathname.replace(/\/\d+(?=\/|$)/g, "/<id>"),
        host_kind: original.hostname === "localhost" ? "localhost" : original.hostname === "127.0.0.1" ? "loopback-ip" : "tenant-or-platform-localhost",
        auth_header_present: Boolean(h.authorization),
        cookie_header_present: Boolean(h.cookie),
        csrf_header_present: Boolean(h["x-csrf-token"] || h["x-xsrf-token"]),
        origin_present: Boolean(h.origin),
      };
      let response: APIResponse;
      try {
        response = await route.fetch({ url: upstream.toString(), headers, maxRedirects: 0, maxRetries: 0, timeout: 60_000 });
      } catch (error) {
        appendFileSync(auditFile, JSON.stringify({ ...meta, phase: "upstream", transport_failure: error instanceof Error ? error.name : "unknown" }) + "\n", "utf8");
        await route.abort("failed").catch(() => {});
        return;
      }
      const rh = response.headersArray();
      appendFileSync(auditFile, JSON.stringify({ ...meta, status: response.status(), response_cookie_headers: rh.filter(({ name }) => name.toLowerCase() === "set-cookie").length, cors_allow_origin_present: rh.some(({ name }) => name.toLowerCase() === "access-control-allow-origin"), response_is_real_fixture_http: true }) + "\n", "utf8");
      try {
        await route.fulfill({ response });
      } catch (error) {
        appendFileSync(auditFile, JSON.stringify({ ...meta, phase: "browser_delivery", transport_failure: error instanceof Error ? error.name : "unknown" }) + "\n", "utf8");
        await route.abort("failed").catch(() => {});
      } finally {
        await response.dispose().catch(() => {});
      }
    });
    await use();
    if (existsSync(auditFile)) {
      await testInfo.attach("Loopback API audit (redacted)", { path: auditFile, contentType: "application/x-ndjson" });
    }
  }, { auto: true }],
});

// Use Playwright's original test object unless bridge mode is explicitly enabled.
export const test = enabled ? bridgedTest : base;
