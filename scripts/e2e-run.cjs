/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS orchestrator for the isolated real DATN E2E suite */
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { removeTreeSafely } = require("./e2e-fs-safe.cjs");

const frontendDir = path.resolve(__dirname, "..");
const backendDir = path.resolve(frontendDir, "..", "backend");
const apiPort = String(process.env.E2E_API_PORT || 18460);
const appPort = String(process.env.E2E_APP_PORT || 18461);

function findApache() {
  if (process.env.APACHE_HTTPD_BIN) return process.env.APACHE_HTTPD_BIN;
  const root = "C:/laragon/bin/apache";
  if (!fs.existsSync(root)) return null;
  for (const dir of fs.readdirSync(root)) {
    const bin = path.join(root, dir, "bin", "httpd.exe");
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

function getRealPrerequisiteIssues() {
  const issues = [];
  if (!fs.existsSync(backendDir)) {
    issues.push(`backend directory not found at ${backendDir}`);
    return issues;
  }
  if (!fs.existsSync(path.join(backendDir, "artisan"))) {
    issues.push("backend/artisan not found");
  }
  const vendorDir = path.join(backendDir, "vendor");
  if (!fs.existsSync(vendorDir)) {
    issues.push("backend/vendor not found (Composer dependencies are required)");
  } else if (!fs.existsSync(path.join(vendorDir, "autoload.php"))) {
    issues.push("backend/vendor/autoload.php not found (Composer dependencies are incomplete)");
  }

  const php = process.env.PHP_BIN || "php";
  const phpResult = spawnSync(php, ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
  if (phpResult.error || phpResult.status !== 0 || !phpResult.stdout.trim()) {
    issues.push(`PHP executable unavailable (${process.env.PHP_BIN || "php"})`);
  } else {
    const phpDir = path.dirname(phpResult.stdout.trim());
    if (!fs.existsSync(path.join(phpDir, "php8apache2_4.dll"))) {
      issues.push(`php8apache2_4.dll not found in ${phpDir}`);
    }
  }

  const apache = findApache();
  if (!apache || !fs.existsSync(apache)) {
    issues.push(
      process.env.APACHE_HTTPD_BIN
        ? `Apache httpd not found at APACHE_HTTPD_BIN=${process.env.APACHE_HTTPD_BIN}`
        : "Apache httpd not found (set APACHE_HTTPD_BIN or install Laragon Apache)",
    );
  }
  return issues;
}

function resolvePlaywrightCli() {
  return require.resolve("@playwright/test/cli");
}

function cleanupRunRoot(runRoot) {
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    removeTreeSafely(runRoot);
    if (!fs.existsSync(runRoot)) return;
    Atomics.wait(sleeper, 0, 0, 500);
  }
}

function main() {
  const missing = getRealPrerequisiteIssues();
  if (missing.length > 0) {
    console.error("[e2e] real-mode prerequisites are missing; refusing to fall back:");
    for (const issue of missing) {
      console.error(`[e2e] - ${issue}`);
    }
    return 1;
  }

  const runRoot = fs.mkdtempSync(path.join(os.tmpdir(), "datn-e2e-"));
  console.log(`[e2e] running isolated real E2E suite in ${runRoot}`);

  return new Promise((resolve) => {
    let cli;
    try {
      cli = resolvePlaywrightCli();
    } catch (error) {
      console.error(`[e2e] could not resolve @playwright/test CLI: ${error.message}`);
      cleanupRunRoot(runRoot);
      resolve(1);
      return;
    }

    const child = spawn(process.execPath, [cli, "test", ...process.argv.slice(2)], {
      cwd: frontendDir,
      env: {
        ...process.env,
        E2E_API_PORT: apiPort,
        E2E_APP_PORT: appPort,
        E2E_RUN_ROOT: runRoot,
      },
      stdio: "inherit",
    });

    let settled = false;
    const finish = (code) => {
      if (settled) return;
      settled = true;
      cleanupRunRoot(runRoot);
      resolve(code);
    };

    child.on("error", (error) => {
      console.error(`[e2e] failed to start Playwright: ${error.message}`);
      finish(1);
    });
    child.on("exit", (code, signal) => {
      if (signal) {
        console.error(`[e2e] Playwright terminated by signal ${signal}.`);
      }
      finish(code ?? 1);
    });

    const stop = () => {
      if (!child.killed) child.kill();
    };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    process.on("exit", () => {
      if (!settled) cleanupRunRoot(runRoot);
    });
  });
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
