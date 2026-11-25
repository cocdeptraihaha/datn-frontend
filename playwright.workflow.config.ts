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
  retries: 0,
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
      command: "node scripts/e2e-backend.cjs",
      cwd: ".",
      url: "http://127.0.0.1:8000/up",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DB_CONNECTION: "pgsql",
        DB_SCHEMA: process.env.E2E_SCHEMA ?? "tenant_shopao_e2e",
        TENANCY_TEMPLATE_CONNECTION: "pgsql",
        PGCONNECT_TIMEOUT: "5",
        PGOPTIONS: "-c statement_timeout=20000 -c lock_timeout=5000",
        // E2E reads the OTP from this log line instead of a real inbox.
        CUSTOMER_OTP_LOG: "true",
        MAIL_MAILER: "log",
      },
    },
    {
      command: "npm run start -- -H 127.0.0.1 -p 3000",
      cwd: ".",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
