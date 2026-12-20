/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS watchdog helper */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { removeTreeSafely } = require("./e2e-fs-safe.cjs");

const parentPid = Number(process.argv[2]);
const childPids = (process.argv[3] || "")
  .split(",")
  .map((value) => Number(value))
  .filter((value) => Number.isFinite(value) && value > 0);
const directories = process.argv.slice(4);

const normalizeForCompare = (value) =>
  process.platform === "win32" ? value.toLowerCase() : value;

const tempRoot = path.resolve(os.tmpdir());
let realTempRoot = null;
try {
  realTempRoot = fs.realpathSync(tempRoot);
} catch {
  realTempRoot = tempRoot;
}

function isRemovableSmokeDirectory(directory) {
  if (typeof directory !== "string" || directory.trim() === "") return false;

  const resolved = path.resolve(directory);
  const base = path.basename(resolved);
  if (!/^datn-smoke-[A-Za-z0-9_-]+$/.test(base)) return false;

  const parent = path.dirname(resolved);
  if (
    normalizeForCompare(parent) !== normalizeForCompare(tempRoot) &&
    normalizeForCompare(parent) !== normalizeForCompare(realTempRoot)
  ) {
    return false;
  }

  let stat;
  try {
    stat = fs.lstatSync(resolved);
  } catch {
    return false;
  }
  if (!stat.isDirectory() || stat.isSymbolicLink()) return false;

  try {
    const realResolved = fs.realpathSync(resolved);
    return (
      normalizeForCompare(path.dirname(realResolved)) ===
        normalizeForCompare(realTempRoot) &&
      normalizeForCompare(path.basename(realResolved)) === normalizeForCompare(base)
    );
  } catch {
    return false;
  }
}

const removableDirectories = directories.filter(isRemovableSmokeDirectory);

const removeDirectories = () => {
  for (const directory of removableDirectories) {
    try {
      if (!isRemovableSmokeDirectory(directory)) continue;
      removeTreeSafely(path.resolve(directory));
    } catch {
      // Best-effort cleanup; the OS temp directory is disposable.
    }
  }
};

const cleanup = () => {
  for (const pid of childPids) {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
      timeout: 5000,
    });
  }
  removeDirectories();
  setTimeout(removeDirectories, 500);
  setTimeout(() => {
    removeDirectories();
    process.exit(0);
  }, 1500);
};

const timer = setInterval(() => {
  let parentAlive = true;
  try {
    process.kill(parentPid, 0);
  } catch {
    parentAlive = false;
  }
  if (!parentAlive) {
    clearInterval(timer);
    cleanup();
  }
}, 1000);
