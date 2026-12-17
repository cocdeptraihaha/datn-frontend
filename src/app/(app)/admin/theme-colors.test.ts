// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const adminRoot = path.join(process.cwd(), "src/app/(app)/admin");

const collectPages = (dir: string): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectPages(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry) && entry !== "layout.tsx") {
      files.push(full);
    }
  }
  return files;
};

const fixedColorUtility = new RegExp(
  "(?<![\\w-])(?:bg|text|border|ring|divide|placeholder|outline|shadow|fill|stroke|ring-offset|from|to|via)-" +
    "(?:white|black|slate|gray|zinc|neutral|stone|emerald|green|red|rose|amber|yellow|orange|blue|sky|indigo|violet|purple|pink|teal|cyan|lime|fuchsia)" +
    "(?:-\\d+)?(?:\\/\\d+)?(?![\\w-])",
);

const files = collectPages(adminRoot);

describe("Merchant Admin page theme colors", () => {
  it("uses shared semantic tokens instead of fixed palette utilities", () => {
    const violations: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      const matches = content.match(new RegExp(fixedColorUtility, "g"));
      if (matches) {
        violations.push(`${path.relative(adminRoot, file)}: ${[...new Set(matches)].join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps raw colors only in merchant-owned color inputs", () => {
    const violations: string[] = [];
    for (const file of files) {
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, index) => {
        if (line.includes("colorCode") || line.includes('placeholder="#FF0000"')) return;
        if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(line)) {
          violations.push(`${path.relative(adminRoot, file)}:${index + 1}: ${line.trim()}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });
});
