import { defineConfig, devices } from "@playwright/test";

/**
 * Full merchant -> storefront -> order workflow against a disposable tenant
 * schema, so the real public data is never touched.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /full-workflow\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 2,
  timeout: 240_000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "php artisan serve --host=127.0.0.1 --port=8000",
      cwd: "../backend",
      url: "http://127.0.0.1:8000/up",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DB_CONNECTION: "pgsql",
        DB_SCHEMA: process.env.E2E_SCHEMA ?? "tenant_shopao_e2e",
        TENANCY_TEMPLATE_CONNECTION: "pgsql",
        PGCONNECT_TIMEOUT: "5",
        PGOPTIONS: "-c statement_timeout=20000 -c lock_timeout=5000",
      },
    },
    {
      command: "npm run build && npm run start -- -H 127.0.0.1 -p 3000",
      cwd: ".",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
