import { defineConfig, devices } from "@playwright/test";

const APP_PORT = Number(process.env.E2E_MOCK_APP_PORT ?? 18300);
const EXPLICIT_BASE_URL = process.env.E2E_BASE_URL?.trim();
const BASE_URL = EXPLICIT_BASE_URL || `http://127.0.0.1:${APP_PORT}`;
const API_ORIGIN = "http://127.0.0.1:8000/api";
const PROVINCES_ORIGIN = "http://127.0.0.1:8000/provinces-api";

export default defineConfig({
  testDir: "./e2e",
  testIgnore: /full-workflow\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  expect: { timeout: 20_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    launchOptions: {
      args: [
        "--no-proxy-server",
        "--host-resolver-rules=MAP localhost 127.0.0.1, MAP platform.localhost 127.0.0.1, MAP demo-shop.localhost 127.0.0.1",
      ],
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  ...(EXPLICIT_BASE_URL
    ? {}
    : {
        webServer: {
          command: `npm run dev -- --hostname 127.0.0.1 --port ${APP_PORT}`,
          url: `http://127.0.0.1:${APP_PORT}`,
          reuseExistingServer: false,
          timeout: 300_000,
          env: {
            NODE_ENV: "development",
            NEXT_TELEMETRY_DISABLED: "1",
            PORT: String(APP_PORT),
            NEXT_PUBLIC_API_BASE_URL: API_ORIGIN,
            BACKEND_API_URL: API_ORIGIN,
            NEXT_PUBLIC_PROVINCES_API_BASE: PROVINCES_ORIGIN,
            NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
            NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
          },
        },
      }),
});
