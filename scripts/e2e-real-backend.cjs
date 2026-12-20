/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS launcher for the isolated real E2E backend */
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { removeTreeSafely } = require("./e2e-fs-safe.cjs");

const frontendDir = path.resolve(__dirname, "..");
const backendSource = path.resolve(frontendDir, "..", "backend");
const apiPort = Number(process.env.E2E_JOURNEY_API_PORT || 18460);
const appPort = Number(process.env.E2E_JOURNEY_APP_PORT || 18461);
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

if (!fs.existsSync(backendSource)) {
  console.error(`[e2e-real] Backend source directory was not found: ${backendSource}`);
  process.exit(1);
}
const vendorSource = path.join(backendSource, "vendor");
if (!fs.existsSync(path.join(vendorSource, "autoload.php"))) {
  console.error(
    `[e2e-real] Backend Composer dependencies are missing: ${path.join(vendorSource, "autoload.php")}`,
  );
  process.exit(1);
}

const apache = findApache();
const phpDir = phpDirectory();
const phpModule = phpDir ? path.join(phpDir, "php8apache2_4.dll") : null;

if (!apache || !fs.existsSync(apache)) {
  console.error("[e2e-real] Apache httpd was not found.");
  process.exit(1);
}
if (!phpDir || !phpModule || !fs.existsSync(phpModule)) {
  console.error("[e2e-real] PHP Apache module php8apache2_4.dll was not found.");
  process.exit(1);
}

const ownsRoot = !process.env.E2E_JOURNEY_RUN_ROOT;
const runRoot = process.env.E2E_JOURNEY_RUN_ROOT
  ? path.resolve(process.env.E2E_JOURNEY_RUN_ROOT)
  : fs.mkdtempSync(path.join(os.tmpdir(), "datn-journey-"));
if (!ownsRoot && fs.existsSync(runRoot)) {
  const existingEntries = fs.readdirSync(runRoot);
  if (existingEntries.length > 0) {
    console.error(`[e2e-real] E2E_JOURNEY_RUN_ROOT must be a fresh empty directory: ${runRoot}`);
    process.exit(1);
  }
}
const workspace = path.join(runRoot, "backend");
const databaseDir = path.join(runRoot, "demo-data");
const apachePrefix = path.join(runRoot, "apache");

const cleanupRoot = () => {
  if (!ownsRoot) return;
  removeTreeSafely(runRoot);
  removeTreeSafely(runRoot);
};

const fail = (message) => {
  console.error(`[e2e-real] ${message}`);
  cleanupRoot();
  process.exit(1);
};

if (fs.existsSync(workspace)) {
  fail(`Workspace already exists: ${workspace}`);
}
fs.mkdirSync(workspace, { recursive: true });
fs.mkdirSync(databaseDir, { recursive: true });
fs.mkdirSync(apachePrefix, { recursive: true });

console.log(`[e2e-real] isolated backend workspace: ${workspace}`);
for (const dir of ["app", "config", "lang", "public", "resources", "routes"]) {
  const source = path.join(backendSource, dir);
  if (fs.existsSync(source)) fs.cpSync(source, path.join(workspace, dir), { recursive: true });
}
for (const file of ["artisan", "composer.json", "composer.lock"]) {
  const source = path.join(backendSource, file);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(workspace, file));
}
for (const dir of ["migrations", "seeders", "factories"]) {
  const source = path.join(backendSource, "database", dir);
  if (fs.existsSync(source)) {
    fs.cpSync(source, path.join(workspace, "database", dir), { recursive: true });
  }
}
for (const file of ["bootstrap/app.php", "bootstrap/providers.php"]) {
  const target = path.join(workspace, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(backendSource, file), target);
}
for (const dir of [
  "bootstrap/cache",
  "storage/app/public",
  "storage/framework/cache/data",
  "storage/framework/sessions",
  "storage/framework/views",
  "storage/logs",
]) {
  fs.mkdirSync(path.join(workspace, dir), { recursive: true });
}
try {
  fs.symlinkSync(path.join(backendSource, "vendor"), path.join(workspace, "vendor"), "junction");
} catch (error) {
  fail(`Could not link backend vendor: ${error.message}`);
}

const staticKey = `base64:${Buffer.alloc(32, 0x2a).toString("base64")}`;
const commonEnv = {
  ...process.env,
  APP_ENV: "local",
  APP_KEY: staticKey,
  DB_CONNECTION: "sqlite",
  DB_URL: "(null)",
  TENANCY_TEMPLATE_CONNECTION: "sqlite",
  TENANCY_ROOT_DOMAIN: "localhost",
  TENANCY_PLATFORM_DOMAIN: "platform.localhost",
  APP_URL: `http://localhost:${apiPort}`,
  FRONTEND_URL: `http://localhost:${appPort}`,
  MAIL_MAILER: "log",
  CUSTOMER_OTP_LOG: "true",
  QUEUE_CONNECTION: "sync",
  CACHE_STORE: "file",
  SESSION_DRIVER: "array",
  DATN_DEMO_PASSWORD: password,
  SEPAY_SAAS_ENVIRONMENT: "sandbox",
};

console.log(`[e2e-real] seeding isolated demo data in ${databaseDir}`);
const seed = spawnSync(
  phpBin,
  ["artisan", "demo:seed", `--database-directory=${databaseDir}`],
  {
    cwd: workspace,
    env: { ...commonEnv, DB_DATABASE: ":memory:", CACHE_STORE: "array" },
    encoding: "utf8",
    timeout: 300_000,
  },
);
if (seed.stdout) process.stdout.write(seed.stdout);
if (seed.stderr) process.stderr.write(seed.stderr);
if (seed.status !== 0 || !String(seed.stdout || "").includes("Demo platform seeded.")) {
  fail(`demo:seed failed with status ${seed.status ?? "unknown"}`);
}

const forward = (value) => value.replace(/\\/g, "/");
const centralDatabase = forward(path.join(databaseDir, "central.sqlite"));
const publicDir = forward(path.join(workspace, "public"));
const serverRoot = forward(path.dirname(path.dirname(apache)));
const mimeTypes = forward(path.join(serverRoot, "conf", "mime.types"));
const phpDirForward = forward(phpDir);
const apachePrefixForward = forward(apachePrefix);

fs.mkdirSync(path.join(apachePrefix, "logs"), { recursive: true });
fs.mkdirSync(path.join(apachePrefix, "temp"), { recursive: true });

const config = `
ServerRoot "${serverRoot}"
Listen 127.0.0.1:${apiPort}
ServerName localhost
AcceptFilter http none
AcceptFilter https none
EnableSendfile Off
EnableMMAP Off
PidFile "${apachePrefixForward}/logs/httpd.pid"
ErrorLog "${apachePrefixForward}/logs/error.log"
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
SetEnv APP_DEBUG false
SetEnv APP_KEY "${staticKey}"
SetEnv DB_CONNECTION sqlite
SetEnv DB_URL (null)
SetEnv DB_DATABASE "${centralDatabase}"
SetEnv TENANCY_TEMPLATE_CONNECTION sqlite
SetEnv TENANCY_ROOT_DOMAIN localhost
SetEnv TENANCY_PLATFORM_DOMAIN platform.localhost
SetEnv APP_URL "http://localhost:${apiPort}"
SetEnv FRONTEND_URL "http://localhost:${appPort}"
SetEnv MAIL_MAILER log
SetEnv CUSTOMER_OTP_LOG true
SetEnv QUEUE_CONNECTION sync
SetEnv CACHE_STORE file
SetEnv SESSION_DRIVER array
SetEnv LOG_CHANNEL stack
SetEnv LOG_LEVEL debug
SetEnv SEPAY_SAAS_ENVIRONMENT sandbox
SetEnv CORS_ALLOWED_ORIGINS "*"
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

console.log(`[e2e-real] starting isolated Apache on 127.0.0.1:${apiPort}`);
const child = spawn(apache, ["-d", apachePrefix, "-f", configPath, "-DFOREGROUND"], {
  cwd: workspace,
  env: { ...commonEnv, PATH: `${phpDir};${process.env.PATH || ""}` },
  stdio: "inherit",
});

let stopping = false;

const killChild = () => {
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

const shutdown = (code) => {
  if (stopping) return;
  stopping = true;
  killChild();
  cleanupRoot();
  process.exit(code);
};

const stop = () => shutdown(0);

child.on("error", (error) => {
  console.error(`[e2e-real] Failed to start Apache: ${error.message}`);
  shutdown(1);
});

child.on("exit", (code, signal) => {
  if (stopping) return;
  console.error(
    `[e2e-real] Apache exited unexpectedly (code=${code ?? "null"}, signal=${signal ?? "null"}).`,
  );
  shutdown(code !== 0 && code !== null ? code : 1);
});

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", () => {
  if (!stopping) killChild();
});
