// @vitest-environment node
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const adminRoot = path.join(process.cwd(), "src/app/(app)/admin");
const adminDir = path.join(process.cwd(), "src/components/admin");
const uiDir = path.join(process.cwd(), "src/components/ui");

const readSource = (filePath: string) => readFileSync(filePath, "utf8");

const collectAdminPages = (dir: string): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectAdminPages(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry) && entry !== "layout.tsx") {
      files.push(full);
    }
  }
  return files;
};

const adminPages = collectAdminPages(adminRoot);

const merchantAdminComponents = readdirSync(adminDir)
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
  .filter((name) => name !== "AdminHeader.tsx" && name !== "AdminSidebar.tsx")
  .map((name) => ({ name, source: readSource(path.join(adminDir, name)) }));

const fixedColorUtility = new RegExp(
  "(?<![\\w-])(?:bg|text|border|ring|divide|placeholder|outline|shadow|fill|stroke|ring-offset|from|to|via)-" +
    "(?:white|black|slate|gray|zinc|neutral|stone|emerald|green|red|rose|amber|yellow|orange|blue|sky|indigo|violet|purple|pink|teal|cyan|lime|fuchsia)" +
    "(?:-\\d+)?(?:\\/\\d+)?(?![\\w-])",
);

const hardcodedColor =
  /#[0-9a-fA-F]{3,6}|(?:bg|text|border|divide|ring|from|to|fill|stroke)-(?:slate|gray|zinc|neutral|stone|white|black|emerald|green|rose|red|amber|yellow|orange|sky|blue|indigo|violet|purple|pink|ml)(?:-|\b)/;

const rawColor = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/;

describe("Merchant Admin page theme colors", () => {
  it("uses shared semantic tokens instead of fixed palette utilities", () => {
    const violations: string[] = [];
    for (const file of adminPages) {
      const content = readSource(file);
      const matches = content.match(new RegExp(fixedColorUtility, "g"));
      if (matches) {
        violations.push(`${path.relative(adminRoot, file)}: ${[...new Set(matches)].join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps raw colors only in merchant-owned color inputs", () => {
    const violations: string[] = [];
    for (const file of adminPages) {
      const lines = readSource(file).split(/\r?\n/);
      lines.forEach((line, index) => {
        if (line.includes("colorCode") || line.includes('placeholder="#FF0000"')) return;
        if (rawColor.test(line)) {
          violations.push(`${path.relative(adminRoot, file)}:${index + 1}: ${line.trim()}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });
});

describe("Merchant Admin semantic theme source", () => {
  it("uses shared semantic tokens instead of hardcoded surface or text colors", () => {
    const offenders = merchantAdminComponents
      .filter(({ source }) => hardcodedColor.test(source))
      .map(({ name }) => name);

    expect(offenders).toEqual([]);
  });

  it("keeps the shared controls used by Merchant Admin on the semantic token interface", () => {
    const button = readSource(path.join(uiDir, "button.tsx"));
    const input = readSource(path.join(uiDir, "input.tsx"));
    const badge = readSource(path.join(uiDir, "badge.tsx"));
    const table = readSource(path.join(uiDir, "table.tsx"));
    const dropdown = readSource(path.join(uiDir, "dropdown-menu.tsx"));

    for (const source of [button, input, badge, table, dropdown]) {
      expect(source).toContain("var(--app-");
    }
    expect(button).toContain("var(--app-primary)");
    expect(input).toContain("var(--app-focus)");
  });

  it("scopes shared dialog, textarea and theme-toggle overrides to the merchant shell", () => {
    const dialog = readSource(path.join(uiDir, "dialog.tsx"));
    const textarea = readSource(path.join(uiDir, "textarea.tsx"));
    const appTheme = readSource(path.join(uiDir, "app-theme.tsx"));

    expect(dialog).toContain("html:has(.admin-shell)");
    expect(textarea).toContain("html:has(.admin-shell)");
    expect(appTheme).toContain("html:has(.admin-shell)");
  });
});
