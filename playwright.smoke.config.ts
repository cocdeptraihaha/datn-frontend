import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 18350;
const API_PORT = 18000;
const API_ORIGIN = `http://localhost:${API_PORT}/api`;
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";

export default defineConfig({
  testDir: "./e2e-smoke",
  testMatch: [/superadmin-smoke\.spec\.ts/, /parity\.spec\.ts/],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "retain-on-failure",
    launchOptions: {
      args: [
        "--no-proxy-server",
        "--host-resolver-rules=MAP localhost 127.0.0.1, MAP platform.localhost 127.0.0.1, MAP bep-nha.localhost 127.0.0.1, MAP goc-so.localhost 127.0.0.1",
      ],
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node scripts/e2e-smoke-backend.cjs",
      cwd: ".",
      url: `http://127.0.0.1:${API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_API_PORT: String(API_PORT),
        E2E_DEMO_PASSWORD: DEMO_PASSWORD,
      },
    },
    {
      command: "node scripts/e2e-smoke-frontend.cjs",
      cwd: ".",
      url: `http://127.0.0.1:${APP_PORT}/auth/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_APP_PORT: String(APP_PORT),
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(APP_PORT),
        NEXT_PUBLIC_API_BASE_URL: API_ORIGIN,
        BACKEND_API_URL: API_ORIGIN,
        NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
        NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      },
    },
  ],
});
