import { defineConfig, devices } from "@playwright/test";
import {
  MOCK_API_ORIGIN,
  MOCK_APP_ORIGIN,
  MOCK_APP_PORT,
  MOCK_PROVINCES_ORIGIN,
} from "./e2e/support/mock-env";

const SUITES = ["mock", "journey", "smoke", "puck", "perf"] as const;
type Suite = (typeof SUITES)[number];

const requestedSuite = (process.env.E2E_SUITE?.trim().toLowerCase() || "mock") as Suite;
if (!SUITES.includes(requestedSuite)) {
  throw new Error(
    `Unknown E2E_SUITE="${requestedSuite}". Expected one of: ${SUITES.join(", ")}.`,
  );
}
const SUITE = requestedSuite;

const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";
const JOURNEY_RUN_ROOT = process.env.E2E_JOURNEY_RUN_ROOT?.trim() ?? "";

if (SUITE === "journey" && !JOURNEY_RUN_ROOT) {
  throw new Error(
    "Journey mode requires E2E_JOURNEY_RUN_ROOT. Run it with npm run test:e2e:journey.",
  );
}

const CHROMIUM_LAUNCH_ARGS = (hosts: string[]) => [
  "--no-proxy-server",
  `--host-resolver-rules=${hosts.map((host) => `MAP ${host} 127.0.0.1`).join(", ")}`,
];

const ignoreSourceDirs = [
  "**/node_modules/**",
  "**/.next/**",
  "**/e2e-artifacts/**",
  "**/test-results/**",
];

const MOCK_HOST_GUARD_PORT = Number(process.env.E2E_MOCK_HOST_GUARD_PORT ?? 18302);
const MOCK_HOST_GUARD_ORIGIN = `http://127.0.0.1:${MOCK_HOST_GUARD_PORT}`;

const mockConfig = defineConfig({
  testDir: ".",
  testIgnore: ignoreSourceDirs,
  testMatch: [
    /cross-role-checkout\.spec\.ts$/,
    /datn-journey\.mock\.spec\.ts$/,
    /host-guard\.mock\.spec\.ts$/,
    /subscription-invoice\.mock\.spec\.ts$/,
    /qr-payment\.mock\.spec\.ts$/,
    /admin-review\.spec\.ts$/,
  ],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  outputDir: "e2e-artifacts/mock/artifacts",
  expect: { timeout: 20_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e-artifacts/mock/report", open: "never" }],
  ],
  use: {
    baseURL: MOCK_APP_ORIGIN,
    actionTimeout: 15_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      args: CHROMIUM_LAUNCH_ARGS([
        "localhost",
        "platform.localhost",
        "demo-shop.localhost",
        "*.localhost",
      ]),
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
      command: "node scripts/e2e-mock-host-guard.cjs",
      cwd: ".",
      url: `${MOCK_HOST_GUARD_ORIGIN}/__mock/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        E2E_MOCK_HOST_GUARD_HOST: "127.0.0.1",
        E2E_MOCK_HOST_GUARD_PORT: String(MOCK_HOST_GUARD_PORT),
      },
    },
    {
      command: "node scripts/e2e-smoke-frontend.cjs",
      url: `http://127.0.0.1:${MOCK_APP_PORT}/auth/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_APP_PORT: String(MOCK_APP_PORT),
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(MOCK_APP_PORT),
        NEXT_PUBLIC_API_BASE_URL: MOCK_API_ORIGIN,
        BACKEND_API_URL: `${MOCK_HOST_GUARD_ORIGIN}/api`,
        NEXT_PUBLIC_PROVINCES_API_BASE: MOCK_PROVINCES_ORIGIN,
        NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
        NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      },
    },
  ],
});

const JOURNEY_APP_PORT = Number(process.env.E2E_JOURNEY_APP_PORT ?? 18461);
const JOURNEY_API_PORT = Number(process.env.E2E_JOURNEY_API_PORT ?? 18460);
const JOURNEY_API_ORIGIN = `http://localhost:${JOURNEY_API_PORT}/api`;

const journeyConfig = defineConfig({
  testDir: ".",
  testIgnore: ignoreSourceDirs,
  testMatch: [/(?:^|[\\/])(?:datn-journey|guest-cod)\.real\.spec\.ts$/],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 900_000,
  outputDir: "e2e-artifacts/journey-real/artifacts",
  expect: { timeout: 20_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e-artifacts/journey-real/report", open: "never" }],
  ],
  use: {
    baseURL: `http://localhost:${JOURNEY_APP_PORT}`,
    actionTimeout: 15_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      args: CHROMIUM_LAUNCH_ARGS(["localhost", "*.localhost"]),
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
      url: `http://127.0.0.1:${JOURNEY_API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_JOURNEY_API_PORT: String(JOURNEY_API_PORT),
        E2E_JOURNEY_APP_PORT: String(JOURNEY_APP_PORT),
        E2E_DEMO_PASSWORD: DEMO_PASSWORD,
        E2E_JOURNEY_RUN_ROOT: JOURNEY_RUN_ROOT,
      },
    },
    {
      command: "node scripts/e2e-smoke-frontend.cjs",
      cwd: ".",
      url: `http://localhost:${JOURNEY_APP_PORT}/auth/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_APP_PORT: String(JOURNEY_APP_PORT),
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(JOURNEY_APP_PORT),
        NEXT_PUBLIC_API_BASE_URL: JOURNEY_API_ORIGIN,
        BACKEND_API_URL: JOURNEY_API_ORIGIN,
        NEXT_PUBLIC_PROVINCES_API_BASE: `http://127.0.0.1:${JOURNEY_APP_PORT}/provinces-api`,
        NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
        NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      },
    },
  ],
});

const SMOKE_APP_PORT = 18350;
const SMOKE_API_PORT = 18000;
const SMOKE_API_ORIGIN = `http://localhost:${SMOKE_API_PORT}/api`;

const smokeConfig = defineConfig({
  testDir: "./e2e-smoke",
  testMatch: [/superadmin-smoke\.spec\.ts$/, /parity\.spec\.ts$/],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${SMOKE_APP_PORT}`,
    trace: "retain-on-failure",
    launchOptions: {
      args: CHROMIUM_LAUNCH_ARGS([
        "localhost",
        "platform.localhost",
        "bep-nha.localhost",
        "goc-so.localhost",
      ]),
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
      url: `http://127.0.0.1:${SMOKE_API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_API_PORT: String(SMOKE_API_PORT),
        E2E_DEMO_PASSWORD: DEMO_PASSWORD,
      },
    },
    {
      command: "node scripts/e2e-smoke-frontend.cjs",
      cwd: ".",
      url: `http://127.0.0.1:${SMOKE_APP_PORT}/auth/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_APP_PORT: String(SMOKE_APP_PORT),
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(SMOKE_APP_PORT),
        NEXT_PUBLIC_API_BASE_URL: SMOKE_API_ORIGIN,
        BACKEND_API_URL: SMOKE_API_ORIGIN,
        NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
        NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      },
    },
  ],
});

const PUCK_APP_PORT = 18451;
const PUCK_API_PORT = 18450;
const PUCK_API_ORIGIN = `http://localhost:${PUCK_API_PORT}/api`;

const puckConfig = defineConfig({
  testDir: "./e2e-smoke",
  testMatch: /puck-layouts\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PUCK_APP_PORT}`,
    trace: "retain-on-failure",
    launchOptions: {
      args: CHROMIUM_LAUNCH_ARGS([
        "localhost",
        "platform.localhost",
        "bep-nha.localhost",
        "goc-so.localhost",
      ]),
    },
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
  ],
  webServer: [
    {
      command: "node scripts/e2e-smoke-backend.cjs",
      cwd: ".",
      url: `http://127.0.0.1:${PUCK_API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_API_PORT: String(PUCK_API_PORT),
        E2E_DEMO_PASSWORD: DEMO_PASSWORD,
      },
    },
    {
      command: "node scripts/e2e-smoke-frontend.cjs",
      cwd: ".",
      url: `http://127.0.0.1:${PUCK_APP_PORT}/auth/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_APP_PORT: String(PUCK_APP_PORT),
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(PUCK_APP_PORT),
        NEXT_PUBLIC_API_BASE_URL: PUCK_API_ORIGIN,
        BACKEND_API_URL: PUCK_API_ORIGIN,
        NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
        NEXT_PUBLIC_PLATFORM_DOMAIN: "platform.localhost",
      },
    },
  ],
});

const perfConfig = defineConfig({
  testDir: "./e2e",
  testMatch: /performance\.spec\.ts$/,
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_REAL_STORE_URL ?? "http://lshop.localhost:3000",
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
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1",
      cwd: ".",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});

const configs = {
  mock: mockConfig,
  journey: journeyConfig,
  smoke: smokeConfig,
  puck: puckConfig,
  perf: perfConfig,
} as const;

export default configs[SUITE];
