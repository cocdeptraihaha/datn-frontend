/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS launcher must keep require() for runtime compatibility */
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { removeTreeSafely } = require("./e2e-fs-safe.cjs");

const backendDir = path.resolve(__dirname, "../../backend");
const publicDir = path.join(backendDir, "public").replace(/\\/g, "/");
const apiPort = Number(process.env.E2E_SMOKE_API_PORT || 18000);
const password = process.env.E2E_DEMO_PASSWORD || "E2e-Demo-Pass-123456";
const phpBin = process.env.PHP_BIN || "php";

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

function phpDirectory() {
  const result = spawnSync(phpBin, ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
  if (result.status !== 0 || !result.stdout) return null;
  return path.dirname(result.stdout.trim());
}

const apache = findApache();
const phpDir = phpDirectory();
const phpModule = phpDir ? path.join(phpDir, "php8apache2_4.dll") : null;

if (!apache || !fs.existsSync(apache) || !fs.statSync(apache).isFile()) {
  console.error(
    "[e2e-smoke] Apache httpd was not found. Set APACHE_HTTPD_BIN or install Laragon Apache.",
  );
  process.exit(1);
}

if (!phpDir || !phpModule || !fs.existsSync(phpModule) || !fs.statSync(phpModule).isFile()) {
  console.error(
    "[e2e-smoke] PHP Apache module (php8apache2_4.dll) was not found for the configured PHP binary.",
  );
  process.exit(1);
}

const databaseDir = fs.mkdtempSync(path.join(os.tmpdir(), "datn-smoke-"));
const apachePrefix = fs.mkdtempSync(path.join(os.tmpdir(), "datn-smoke-apache-"));

const commonEnv = {
  ...process.env,
  APP_ENV: "local",
  DB_CONNECTION: "sqlite",
  DB_URL: "(null)",
  TENANCY_TEMPLATE_CONNECTION: "sqlite",
  TENANCY_ROOT_DOMAIN: "localhost",
  TENANCY_PLATFORM_DOMAIN: "platform.localhost",
  APP_URL: `http://localhost:${apiPort}`,
  MAIL_MAILER: "log",
  QUEUE_CONNECTION: "sync",
  CACHE_STORE: "array",
  SESSION_DRIVER: "array",
  DATN_DEMO_PASSWORD: password,
  SEPAY_SAAS_ENVIRONMENT: "sandbox",
};

console.log(`[e2e-smoke] seeding disposable SQLite demo in ${databaseDir}`);
const seed = spawnSync(
  phpBin,
  ["artisan", "demo:seed", `--database-directory=${databaseDir}`],
  {
    cwd: backendDir,
    env: { ...commonEnv, DB_DATABASE: ":memory:" },
    encoding: "utf8",
    timeout: 240_000,
  },
);

if (seed.stdout) process.stdout.write(seed.stdout);
if (seed.stderr) process.stderr.write(seed.stderr);

const cleanupDirs = () => {
  for (const dir of [databaseDir, apachePrefix]) {
    removeTreeSafely(dir);
  }
};

if (seed.status !== 0 || !String(seed.stdout || "").includes("Demo platform seeded.")) {
  console.error(`[e2e-smoke] demo seed failed with status ${seed.status ?? "unknown"}`);
  cleanupDirs();
  process.exit(seed.status || 1);
}

const centralDatabase = path.join(databaseDir, "central.sqlite").replace(/\\/g, "/");
const children = [];

fs.mkdirSync(path.join(apachePrefix, "logs"), { recursive: true });
fs.mkdirSync(path.join(apachePrefix, "temp"), { recursive: true });
const serverRoot = path.dirname(path.dirname(apache)).replace(/\\/g, "/");
const mimeTypes = path.join(serverRoot, "conf", "mime.types").replace(/\\/g, "/");
const phpDirForward = phpDir.replace(/\\/g, "/");

const config = `
ServerRoot "${serverRoot}"
Listen 127.0.0.1:${apiPort}
ServerName localhost
AcceptFilter http none
AcceptFilter https none
EnableSendfile Off
EnableMMAP Off
PidFile "${apachePrefix.replace(/\\/g, "/")}/logs/httpd.pid"
ErrorLog "${apachePrefix.replace(/\\/g, "/")}/logs/error.log"
LogLevel info
LogFormat "%h %t %r %>s %b %D" e2e
CustomLog "${apachePrefix.replace(/\\/g, "/")}/logs/access.log" e2e
LoadModule access_compat_module modules/mod_access_compat.so
LoadModule authz_core_module modules/mod_authz_core.so
LoadModule authz_host_module modules/mod_authz_host.so
LoadModule dir_module modules/mod_dir.so
LoadModule env_module modules/mod_env.so
LoadModule log_config_module modules/mod_log_config.so
LoadModule mime_module modules/mod_mime.so
LoadModule rewrite_module modules/mod_rewrite.so
LoadModule php_module "${phpDirForward}/php8apache2_4.dll"
PHPIniDir "${phpDirForward}"
TypesConfig "${mimeTypes}"
AddType application/x-httpd-php .php

SetEnv APP_ENV local
SetEnv DB_CONNECTION sqlite
SetEnv DB_URL (null)
SetEnv DB_DATABASE "${centralDatabase}"
SetEnv TENANCY_TEMPLATE_CONNECTION sqlite
SetEnv TENANCY_ROOT_DOMAIN localhost
SetEnv TENANCY_PLATFORM_DOMAIN platform.localhost
SetEnv APP_URL "http://localhost:${apiPort}"
SetEnv MAIL_MAILER log
SetEnv QUEUE_CONNECTION sync
SetEnv CACHE_STORE array
SetEnv SESSION_DRIVER array
SetEnv SEPAY_SAAS_ENVIRONMENT sandbox
SetEnv PLATFORM_SAAS_BANK_BIN 970422
SetEnv PLATFORM_SAAS_BANK_NAME "Ngân hàng Demo E2E"
SetEnv PLATFORM_SAAS_BANK_ACCOUNT 0000000001
SetEnv PLATFORM_SAAS_BANK_HOLDER "DATN E2E"
SetEnv PLATFORM_VIETQR_BASE_URL "https://img.vietqr.io/image"
SetEnv PLATFORM_VIETQR_TEMPLATE compact2

DocumentRoot "${publicDir}"
<Directory "${publicDir}">
    AllowOverride All
    Require all granted
    DirectoryIndex index.php
    FallbackResource /index.php
</Directory>
`;

const configPath = path.join(apachePrefix, "httpd.conf");
fs.writeFileSync(configPath, config, "utf8");

console.log(`[e2e-smoke] starting Apache on 127.0.0.1:${apiPort}`);
children.push(
  spawn(apache, ["-d", apachePrefix, "-f", configPath, "-DFOREGROUND"], {
    cwd: backendDir,
    env: {
      ...commonEnv,
      PATH: `${phpDir};${process.env.PATH || ""}`,
    },
    stdio: "inherit",
  }),
);

const watchdogScript = path.join(__dirname, "e2e-smoke-watchdog.cjs");
if (!process.env.E2E_SMOKE_NO_WATCHDOG) {
  const watchdog = spawn(
    process.execPath,
    [
      watchdogScript,
      String(process.pid),
      children.map((child) => child.pid).filter(Boolean).join(","),
      databaseDir,
      apachePrefix,
    ],
    {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    },
  );
  watchdog.unref();
}

const killChild = (child) => {
  if (!child || !child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
      timeout: 5000,
    });
  } else if (!child.killed) {
    child.kill();
  }
};

const stop = () => {
  for (const child of children) killChild(child);
  cleanupDirs();
  process.exit(0);
};

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", () => {
  for (const child of children) killChild(child);
});
