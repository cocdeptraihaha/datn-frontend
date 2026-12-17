/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS launcher must keep require() for runtime compatibility */
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const sourceDir = path.resolve(__dirname, "..");
const appPort = Number(process.env.E2E_SMOKE_APP_PORT || 18350);
const nextBin = path.join(sourceDir, "node_modules", "next", "dist", "bin", "next");
const workspaceDir = fs.mkdtempSync(path.join(os.tmpdir(), "datn-smoke-next-"));

for (const entry of ["src", "public"]) {
  const source = path.join(sourceDir, entry);
  if (fs.existsSync(source)) {
    fs.cpSync(source, path.join(workspaceDir, entry), { recursive: true });
  }
}

for (const file of [
  "package.json",
  "tsconfig.json",
  "next.config.ts",
  "postcss.config.mjs",
  "next-env.d.ts",
]) {
  const source = path.join(sourceDir, file);
  if (fs.existsSync(source)) {
    fs.copyFileSync(source, path.join(workspaceDir, file));
  }
}

try {
  fs.symlinkSync(
    path.join(sourceDir, "node_modules"),
    path.join(workspaceDir, "node_modules"),
    "junction",
  );
} catch (error) {
  console.error("[e2e-smoke-next] could not link node_modules:", error);
  try {
    fs.rmSync(workspaceDir, { recursive: true, force: true });
  } catch {
    // Temp cleanup is best-effort.
  }
  process.exit(1);
}

console.log(`[e2e-smoke-next] disposable Next workspace: ${workspaceDir}`);
const child = spawn(
  process.execPath,
  [nextBin, "dev", "--webpack", "-p", String(appPort), "-H", "127.0.0.1"],
  {
    cwd: workspaceDir,
    env: {
      ...process.env,
      PORT: String(appPort),
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: "inherit",
  },
);

const watchdogScript = path.join(__dirname, "e2e-smoke-watchdog.cjs");
const watchdog = spawn(
  process.execPath,
  [watchdogScript, String(process.pid), String(child.pid || ""), workspaceDir],
  {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  },
);
watchdog.unref();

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
  killChild(child);
  try {
    fs.rmSync(workspaceDir, { recursive: true, force: true });
  } catch {
    // Windows may hold file handles briefly after the child exits.
  }
  process.exit(0);
};

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", () => {
  killChild(child);
});
