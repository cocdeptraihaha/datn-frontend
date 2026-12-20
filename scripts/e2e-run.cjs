/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS runner for the synthesized Playwright suites */
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const SUITES = ["mock", "journey", "smoke", "puck", "perf"];
const suite = process.argv[2];
const forwarded = process.argv.slice(3);

if (!SUITES.includes(suite)) {
  console.error(`[e2e-run] Unknown suite "${suite ?? ""}". Expected one of: ${SUITES.join(", ")}.`);
  process.exit(1);
}

const frontendDir = path.resolve(__dirname, "..");
const cli = require.resolve("@playwright/test/cli");
const result = spawnSync(process.execPath, [cli, "test", ...forwarded], {
  cwd: frontendDir,
  env: { ...process.env, E2E_SUITE: suite },
  stdio: "inherit",
});

if (result.error) {
  console.error(`[e2e-run] Failed to start Playwright: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
