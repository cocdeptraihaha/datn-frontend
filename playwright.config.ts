import { defineConfig, devices } from "@playwright/test";

const E2E_APP_PORT = Number(process.env.E2E_APP_PORT ?? 18461);
const E2E_API_PORT = Number(process.env.E2E_API_PORT ?? 18460);
const E2E_API_ORIGIN = `http://localhost:${E2E_API_PORT}/api`;
const E2E_RUN_ROOT = process.env.E2E_RUN_ROOT?.trim() ?? "";
const LOOPBACK_API_BRIDGE = process.env.E2E_LOOPBACK_API_BRIDGE === "1";
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";

if (!E2E_RUN_ROOT) {
  throw new Error("E2E_RUN_ROOT is required. Run the isolated suite with `npm run test:e2e`.");
}

const CHROMIUM_LAUNCH_ARGS = (hosts: string[]) => [
  "--no-proxy-server",
  `--host-resolver-rules=${hosts.map((host) => `MAP ${host} 127.0.0.1`).join(", ")}${LOOPBACK_API_BRIDGE ? ", MAP * ~NOTFOUND, EXCLUDE 127.0.0.1" : ""}`,
];

const CONSOLIDATED_SPECS = [
  /(?:^|[\\/])onboarding\.real\.spec\.ts$/,
  /(?:^|[\\/])auth-roles\.real\.spec\.ts$/,
  /(?:^|[\\/])tenant-isolation\.real\.spec\.ts$/,
  /(?:^|[\\/])catalog\.real\.spec\.ts$/,
  /(?:^|[\\/])cart-cod-fulfillment\.real\.spec\.ts$/,
  /(?:^|[\\/])qr-payment\.real\.spec\.ts$/,
  /(?:^|[\\/])editor-publish\.real\.spec\.ts$/,
  /(?:^|[\\/])puck-page-scoped\.real\.spec\.ts$/,
  /(?:^|[\\/])platform-suspend\.real\.spec\.ts$/,
  /(?:^|[\\/])platform-maintenance\.real\.spec\.ts$/,
];

export default defineConfig({
  testDir: "./e2e",
  testMatch: CONSOLIDATED_SPECS,
  testIgnore: [
    /(?:^|[\\/])r8-check-datn-journey\.real\.spec\.ts$/,
    "**/node_modules/**",
    "**/artifacts/**",
  ],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 900_000,
  outputDir: "e2e/artifacts/results",
  expect: { timeout: 20_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e/artifacts/report", open: "never" }],
  ],
  use: {
    baseURL: `http://localhost:${E2E_APP_PORT}`,
    actionTimeout: 15_000,
    navigationTimeout: 60_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      args: CHROMIUM_LAUNCH_ARGS(["localhost", "platform.localhost", "*.localhost"]),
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
      command: "node scripts/e2e-real-backend.cjs",
      cwd: ".",
      url: `http://127.0.0.1:${E2E_API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_API_PORT: String(E2E_API_PORT),
        E2E_APP_PORT: String(E2E_APP_PORT),
        E2E_DEMO_PASSWORD: DEMO_PASSWORD,
        E2E_RUN_ROOT,
      },
    },
    {
      command: "node scripts/e2e-frontend.cjs",
      cwd: ".",
      url: `http://localhost:${E2E_APP_PORT}/auth/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_APP_PORT: String(E2E_APP_PORT),
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(E2E_APP_PORT),
        NEXT_PUBLIC_API_BASE_URL: E2E_API_ORIGIN,
        BACKEND_API_URL: E2E_API_ORIGIN,
        NEXT_PUBLIC_PROVINCES_API_BASE: `http://127.0.0.1:${E2E_APP_PORT}/provinces-api`,
        NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
        NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      },
    },
  ],
});
