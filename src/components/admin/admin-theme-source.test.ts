// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const adminDir = path.join(process.cwd(), "src/components/admin");
const uiDir = path.join(process.cwd(), "src/components/ui");

const readSource = (filePath: string) => readFileSync(filePath, "utf8");

const merchantAdminSources = () =>
  readdirSync(adminDir)
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
    .filter((name) => name !== "AdminHeader.tsx" && name !== "AdminSidebar.tsx")
    .map((name) => ({ name, source: readSource(path.join(adminDir, name)) }));

const HARDCODED_COLOR =
  /#[0-9a-fA-F]{3,6}|(?:bg|text|border|divide|ring|from|to|fill|stroke)-(?:slate|gray|zinc|neutral|stone|white|black|emerald|green|rose|red|amber|yellow|orange|sky|blue|indigo|violet|purple|pink|ml)(?:-|\b)/;

describe("Merchant Admin semantic theme source", () => {
  it("uses shared semantic tokens instead of hardcoded surface or text colors", () => {
    const offenders = merchantAdminSources()
      .filter(({ source }) => HARDCODED_COLOR.test(source))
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
