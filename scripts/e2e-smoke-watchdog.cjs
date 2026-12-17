/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS watchdog helper */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");

const parentPid = Number(process.argv[2]);
const childPids = (process.argv[3] || "")
  .split(",")
  .map((value) => Number(value))
  .filter((value) => Number.isFinite(value) && value > 0);
const directories = process.argv.slice(4);

const removeDirectories = () => {
  for (const directory of directories) {
    try {
      fs.rmSync(directory, { recursive: true, force: true });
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
