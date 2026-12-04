import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 18347;
const API_ORIGIN = "http://127.0.0.1:18348/api";

export default defineConfig({
  testDir: "./e2e-admin-review",
  testMatch: /admin-review\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 120_000,
  use: {
    baseURL: `http://127.0.0.1:${APP_PORT}`,
    trace: "retain-on-failure",
    launchOptions: {
      args: ["--host-resolver-rules=MAP platform.localhost 127.0.0.1"],
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next dev --webpack -p ${APP_PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${APP_PORT}/auth/login`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      NODE_ENV: "development",
      NEXT_PUBLIC_API_BASE_URL: API_ORIGIN,
      BACKEND_API_URL: API_ORIGIN,
      NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
      NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      NEXT_TELEMETRY_DISABLED: "1",
      PORT: String(APP_PORT),
    },
  },
});
