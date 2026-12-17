import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 18451;
const API_PORT = 18450;
const API_ORIGIN = `http://localhost:${API_PORT}/api`;
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";
const FRONTEND_DIR = process.cwd();

function findApache(): string {
  const configured = process.env.APACHE_HTTPD_BIN;
  if (configured) {
    if (!fs.existsSync(configured)) {
      throw new Error(`APACHE_HTTPD_BIN points to a missing file: ${configured}`);
    }
    return configured;
  }

  const root = "C:/laragon/bin/apache";
  if (fs.existsSync(root)) {
    for (const dir of fs.readdirSync(root)) {
      const bin = path.join(root, dir, "bin", "httpd.exe");
      if (fs.existsSync(bin)) {
        return bin;
      }
    }
  }

  throw new Error(
    "Apache httpd.exe was not found. Set APACHE_HTTPD_BIN to the Laragon Apache binary; artisan serve fallback is disabled.",
  );
}

function resolvePhpRuntime(): { phpBin: string; phpDir: string } {
  const configuredBin = process.env.PHP_BIN || "php";
  const result = spawnSync(configuredBin, ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
  if (result.status !== 0 || !result.stdout.trim()) {
    throw new Error(`PHP runtime is unavailable: ${configuredBin}`);
  }
  const phpBin = result.stdout.trim();
  return { phpBin, phpDir: path.dirname(phpBin) };
}

const apacheBin = findApache();
const { phpBin, phpDir } = resolvePhpRuntime();
const apacheModule = path.join(phpDir, "php8apache2_4.dll");
if (!fs.existsSync(apacheModule)) {
  throw new Error(
    `Apache PHP module ${apacheModule} is missing; cannot launch the Laravel backend through Apache only.`,
  );
}

const apacheServerRoot = path.dirname(path.dirname(apacheBin));
const mimeTypes = path.join(apacheServerRoot, "conf", "mime.types");
if (!fs.existsSync(mimeTypes)) {
  throw new Error(`Apache mime.types not found at ${mimeTypes}.`);
}

const backendScript = path.join(FRONTEND_DIR, "scripts", "e2e-smoke-backend.cjs");
const frontendScript = path.join(FRONTEND_DIR, "scripts", "e2e-smoke-frontend.cjs");
if (!fs.existsSync(backendScript) || !fs.existsSync(frontendScript)) {
  throw new Error(
    "Run this config from puck-work/frontend so scripts/e2e-smoke-backend.cjs and scripts/e2e-smoke-frontend.cjs resolve.",
  );
}

export default defineConfig({
  testDir: "./e2e-smoke",
  testMatch: /puck-layouts\.spec\.ts/,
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
        "--host-resolver-rules=MAP localhost 127.0.0.1, MAP platform.localhost 127.0.0.1, MAP bep-nha.localhost 127.0.0.1, MAP goc-so.localhost 127.0.0.1",
      ],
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
      url: `http://127.0.0.1:${API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        E2E_SMOKE_API_PORT: String(API_PORT),
        E2E_DEMO_PASSWORD: DEMO_PASSWORD,
        APACHE_HTTPD_BIN: apacheBin,
        PHP_BIN: phpBin,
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
