/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS helper for isolated E2E temp directories */
const fs = require("node:fs");
const path = require("node:path");

function unlinkLink(target) {
  try {
    fs.unlinkSync(target);
  } catch {
    try {
      fs.rmdirSync(target);
    } catch {
      // Best-effort cleanup of a link inside a disposable temp directory.
    }
  }
}

function removeTreeSafely(target) {
  const resolved = path.resolve(target);
  let stat;
  try {
    stat = fs.lstatSync(resolved);
  } catch {
    return;
  }

  if (stat.isSymbolicLink()) {
    unlinkLink(resolved);
    return;
  }

  if (stat.isDirectory()) {
    let entries = [];
    try {
      entries = fs.readdirSync(resolved);
    } catch {
      return;
    }
    for (const entry of entries) {
      removeTreeSafely(path.join(resolved, entry));
    }
    try {
      fs.rmdirSync(resolved);
    } catch {
      // Best-effort cleanup; parent retries when needed.
    }
    return;
  }

  try {
    fs.unlinkSync(resolved);
  } catch {
    // Best-effort cleanup of a file inside a disposable temp directory.
  }
}

module.exports = { removeTreeSafely };
