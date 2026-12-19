// @vitest-environment node
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const adminRoot = path.join(process.cwd(), "src/app/(app)/admin");
const adminDir = path.join(process.cwd(), "src/components/admin");
const formDir = path.join(process.cwd(), "src/components/form");
const featuresAdminDir = path.join(process.cwd(), "src/features/admin");
const uiDir = path.join(process.cwd(), "src/components/ui");

const readSource = (filePath: string) => readFileSync(filePath, "utf8");

const collectSourceFiles = (dir: string, skipLayout = false): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectSourceFiles(full, skipLayout));
    } else if (
      /\.(ts|tsx)$/.test(entry) &&
      !/\.test\.(ts|tsx)$/.test(entry) &&
      !(skipLayout && entry === "layout.tsx")
    ) {
      files.push(full);
    }
  }
  return files;
};

const adminPages = collectSourceFiles(adminRoot, true);
const adminFeatureFiles = collectSourceFiles(featuresAdminDir);
const adminComponents = collectSourceFiles(adminDir).map((file) => ({
  name: path.relative(adminDir, file),
  source: readSource(file),
}));
const formComponents = collectSourceFiles(formDir).map((file) => ({
  name: path.relative(formDir, file),
  source: readSource(file),
}));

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
    for (const [files, base] of [
      [adminPages, adminRoot],
      [adminFeatureFiles, featuresAdminDir],
    ] as const) {
      for (const file of files) {
        const content = readSource(file);
        const matches = content.match(new RegExp(fixedColorUtility, "g"));
        if (matches) {
          violations.push(`${path.relative(base, file)}: ${[...new Set(matches)].join(", ")}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps raw colors only in merchant-owned color inputs", () => {
    const violations: string[] = [];
    for (const [files, base] of [
      [adminPages, adminRoot],
      [adminFeatureFiles, featuresAdminDir],
    ] as const) {
      for (const file of files) {
        const lines = readSource(file).split(/\r?\n/);
        lines.forEach((line, index) => {
          if (line.includes("colorCode") || line.includes('placeholder="#FF0000"')) return;
          if (rawColor.test(line)) {
            violations.push(`${path.relative(base, file)}:${index + 1}: ${line.trim()}`);
          }
        });
      }
    }
    expect(violations).toEqual([]);
  });
});

describe("Merchant Admin semantic theme source", () => {
  it("uses shared semantic tokens instead of hardcoded surface or text colors", () => {
    const adminOffenders = adminComponents
      .filter(({ source }) => hardcodedColor.test(source))
      .map(({ name }) => name);
    expect(adminOffenders, "merchant admin components").toEqual([]);

    const formOffenders = formComponents
      .filter(({ source }) => hardcodedColor.test(source))
      .map(({ name }) => name);
    expect(formOffenders, "shared form components").toEqual([]);
  });

  it("keeps the moved shell modules wired to the admin-shell scope and tokens", () => {
    const shell = readSource(path.join(adminDir, "AdminShell.tsx"));
    const shellModules = [
      shell,
      readSource(path.join(adminDir, "AdminHeader.tsx")),
      readSource(path.join(adminDir, "AdminSidebar.tsx")),
    ];

    expect(shell).toContain("admin-shell");
    for (const source of shellModules) {
      expect(source).toContain("var(--app-");
    }
  });

  it("keeps shared form primitives on the semantic token interface", () => {
    const field = readSource(path.join(formDir, "Field.tsx"));
    const error = readSource(path.join(formDir, "FormFieldError.tsx"));
    expect(field).toContain("var(--app-muted-foreground)");
    expect(error).toContain("var(--app-danger)");

    for (const { name, source } of formComponents) {
      const matches = [...source.matchAll(new RegExp(fixedColorUtility, "g"))].map(
        (match) => match[0],
      );
      expect(matches, name).toEqual([]);
    }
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
