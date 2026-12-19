// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/storefront-theme";

const root = process.cwd();
const css = readFileSync(path.join(root, "src/page-builder/editor/puck-theme.css"), "utf8");
const globalsCss = readFileSync(path.join(root, "src/app/globals.css"), "utf8");

const extractTokens = (body: string): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    vars[match[1]] = match[2].toLowerCase();
  }
  return vars;
};

const blockContaining = (marker: string): string => {
  const at = globalsCss.indexOf(marker);
  if (at === -1) {
    throw new Error(`Token not found in globals.css: ${marker}`);
  }
  const open = globalsCss.lastIndexOf("{", at);
  const close = globalsCss.indexOf("}", at);
  return globalsCss.slice(open + 1, close);
};

const blockAfter = (selector: string): string => {
  const start = globalsCss.indexOf(selector);
  if (start === -1) {
    throw new Error(`Selector not found in globals.css: ${selector}`);
  }
  const open = globalsCss.indexOf("{", start);
  const close = globalsCss.indexOf("}", open);
  return globalsCss.slice(open + 1, close);
};

const lightTokens = extractTokens(blockContaining("--app-sidebar:"));
const darkTokens = extractTokens(blockAfter('html[data-app-theme="dark"] {'));

const stripComments = (value: string) => value.replace(/\/\*[\s\S]*?\*\//g, "");

const fixedPaletteUtility =
  /(?:text|bg|border|ring|placeholder:text|focus:border|focus-visible:ring|hover:bg|hover:text|disabled:bg|disabled:text|disabled:border)-(?:slate|gray|zinc|neutral|stone|red|rose|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|white|black)\b/g;

const rawColorLiteral = /#[0-9a-fA-F]{3,8}\b/;

const splitTopLevel = (selectors: string): string[] => {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const char of selectors) {
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
};

describe("Puck editor theme CSS", () => {
  it("uses only shared --app-* tokens, with no hardcoded colors", () => {
    const source = stripComments(css);
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\brgba?\(|\bhsla?\(/);
    expect(source).toMatch(/var\(--app-primary\)/);
    expect(source).toMatch(/color-mix\(in srgb, var\(--app-primary\)/);
    expect(source).not.toMatch(/--tenant-/);
    expect(source).not.toMatch(/\.storefront-layout/);
  });

  it("scopes every rule to the editor wrapper or its portaled surfaces", () => {
    const source = stripComments(css);
    const rules = source.split("}").map((chunk) => chunk.split("{")[0]?.trim()).filter(Boolean);
    expect(rules.length).toBeGreaterThan(10);
    for (const selectorList of rules) {
      for (const selector of splitTopLevel(selectorList)) {
        const scoped =
          selector.includes(".puck-editor-surface") ||
          selector.includes("html:has(.puck-editor-surface)");
        expect(scoped, `Unscoped selector: ${selector}`).toBe(true);
      }
    }
    expect(source).toContain("html:has(.puck-editor-surface) #puck-portal-root");
    expect(source).toContain("html:has(.puck-editor-surface) [data-puck-overlay-portal]");
    expect(source).toContain("html:has(.puck-editor-surface) [data-radix-popper-content-wrapper]");
  });

  it("maps the installed Puck tokens to both theme palettes", () => {
    const expected: Array<[string, string]> = [
      ["--puck-color-surface", "var(--app-card)"],
      ["--puck-color-surface-muted", "var(--app-muted)"],
      ["--puck-color-surface-subtle", "var(--app-canvas)"],
      ["--puck-color-surface-inverse", "var(--app-card-foreground)"],
      ["--puck-color-border", "var(--app-border)"],
      ["--puck-color-text", "var(--app-card-foreground)"],
      ["--puck-color-text-secondary", "var(--app-card-foreground)"],
      ["--puck-color-text-muted", "var(--app-muted-foreground)"],
      ["--puck-color-text-subtle", "var(--app-muted-foreground)"],
      ["--puck-color-text-inverse", "var(--app-primary-foreground)"],
      ["--puck-color-interactive", "var(--app-primary)"],
      ["--puck-color-interactive-hover", "var(--app-primary-hover)"],
      ["--puck-color-interactive-soft", "var(--app-accent)"],
      ["--puck-color-focus-ring", "var(--app-focus)"],
      ["--puck-color-overlay-backdrop", "var(--app-overlay)"],
      ["--puck-color-selection-border", "var(--app-primary)"],
      ["--puck-color-line-placeholder", "var(--app-primary)"],
      ["--puck-field-color-bg", "var(--app-card)"],
      ["--puck-field-color-text", "var(--app-card-foreground)"],
      ["--puck-field-color-border", "var(--app-input)"],
      ["--puck-field-color-border-focus", "var(--app-focus)"],
      ["--puck-field-label-color-text", "var(--app-card-foreground)"],
      ["--puck-fieldtabs-color-bg-selected", "var(--app-accent)"],
      ["--puck-fieldtabs-color-text-selected", "var(--app-accent-foreground)"],
      ["--puck-drawer-item-color-bg", "var(--app-card)"],
      ["--puck-drawer-item-color-text", "var(--app-card-foreground)"],
      ["--puck-outline-color-text", "var(--app-card-foreground)"],
      ["--puck-outline-color-border-selected", "var(--app-primary)"],
      ["--puck-actionbar-color-bg", "var(--app-sidebar)"],
      ["--puck-actionbar-color-text", "var(--app-sidebar-foreground)"],
      ["--puck-header-color-bg", "var(--app-card)"],
      ["--puck-header-color-text", "var(--app-card-foreground)"],
      ["--puck-sidebar-left-color-bg", "var(--app-card)"],
      ["--puck-sidebar-right-color-bg", "var(--app-card)"],
      ["--puck-pluginbar-color-bg", "var(--app-card)"],
      ["--puck-pluginbar-color-text", "var(--app-muted-foreground)"],
      ["--puck-button-primary-color-bg", "var(--app-primary)"],
      ["--puck-button-primary-color-text", "var(--app-primary-foreground)"],
      ["--puck-button-secondary-color-text", "var(--app-card-foreground)"],
      ["--puck-iconbutton-color-bg-hover", "var(--app-accent)"],
    ];

    for (const [token, value] of expected) {
      expect(css, `${token} should map to ${value}`).toContain(`${token}: ${value};`);
    }
  });

  it("themes inputs, placeholders, focus, selection, scrollbars and portaled dialogs without touching the preview", () => {
    expect(css).toContain("::placeholder");
    expect(css).toMatch(/::placeholder\s*\{[^}]*color:\s*var\(--app-muted-foreground\)/);
    expect(css).toMatch(/accent-color:\s*var\(--app-primary\)/);
    expect(css).toMatch(/scrollbar-width:\s*thin/);
    expect(css).toMatch(/scrollbar-color:\s*var\(--app-muted-foreground\)\s+var\(--app-muted\)/);
    expect(css).toContain("::-webkit-scrollbar-thumb");
    expect(css).toMatch(/:focus-visible[^{]*\{[^}]*outline-color:\s*var\(--app-focus\)/);
    expect(css).toMatch(/::selection/);
    expect(css).toContain("select option");
    expect(css).toContain(':not([data-puck-preview] *)');
    expect(css).toContain("#puck-portal-root :is(textarea, select, input");
  });

  it("keeps inverse surfaces, inverse controls and inline menus readable in both modes", () => {
    expect(css).toContain("--puck-color-surface-inverse: var(--app-card-foreground);");
    expect(css).toContain("--puck-color-text-inverse: var(--app-primary-foreground);");
    expect(css).toContain("--puck-color-interactive-inverse-hover: var(--app-accent);");
    expect(css).toContain("--puck-color-interactive-inverse-active: var(--app-accent);");
    expect(css).toMatch(
      /--puck-color-border-inverse:\s*color-mix\(in srgb,\s*var\(--puck-color-text-inverse\)/,
    );
    expect(css).toContain("--puck-actionbar-color-bg: var(--app-sidebar);");
    expect(css).toContain("--puck-actionbar-color-text: var(--app-sidebar-foreground);");
    expect(css).toContain("--puck-actionbar-color-separator: color-mix(in srgb, var(--app-sidebar-foreground) 25%, transparent);");
    expect(css).toMatch(
      /\[class\*="RichTextMenu--inline"\] \[class\*="RichTextMenu-group"\][\s\S]*?color:\s*var\(--puck-actionbar-color-text\)/,
    );
    expect(css).toMatch(
      /\[class\*="RichTextMenu--inline"\] \[class\*="RichTextMenu-group"\] \+ \[class\*="RichTextMenu-group"\][\s\S]*?border-left-color:\s*var\(--puck-actionbar-color-separator\)/,
    );

    const assertMode = (mode: string, tokens: Record<string, string>) => {
      const need = (name: string) => {
        const value = tokens[name];
        expect(value, `${mode}: ${name}`).toBeDefined();
        return value as string;
      };
      const assert = (label: string, fg: string, bg: string, minimum: number) => {
        const ratio = contrastRatio(need(fg), need(bg));
        expect(
          ratio,
          `${mode} ${label} (${need(fg)} on ${need(bg)}) is ${ratio.toFixed(2)}:1, needs ${minimum}:1`,
        ).toBeGreaterThanOrEqual(minimum);
      };

      assert("inverse text", "--app-primary-foreground", "--app-card-foreground", 4.5);
      assert("inverse hover", "--app-accent", "--app-card-foreground", 4.5);
      assert("action bar text", "--app-sidebar-foreground", "--app-sidebar", 4.5);
      assert("primary button text", "--app-primary-foreground", "--app-primary", 4.5);
    };

    assertMode("light", lightTokens);
    assertMode("dark", darkTokens);
  });
});

describe("editor-only Puck field components use shared tokens", () => {
  const fieldsDir = path.join(root, "src/page-builder/fields");
  const fieldFiles = readdirSync(fieldsDir)
    .filter((name) => /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name))
    .sort();
  const themeField = "themeField.tsx";

  it("covers the extracted field components, including the theme field", () => {
    expect(fieldFiles).toEqual(
      expect.arrayContaining([
        "gridSpansField.tsx",
        "iconImageField.tsx",
        "imageListField.tsx",
        "productSpecRowsField.tsx",
        "storefrontBannersField.tsx",
        themeField,
      ]),
    );
  });

  it("removes hardcoded palette utilities", () => {
    for (const file of fieldFiles) {
      const source = readFileSync(path.join(fieldsDir, file), "utf8");
      expect([...source.matchAll(fixedPaletteUtility)].map((match) => match[0]), file).toEqual([]);
      expect(source, `${file} should use --app-* variables`).toContain("var(--app-");
    }
  });

  it("keeps raw color literals out of field components except theme contrast constants", () => {
    for (const file of fieldFiles.filter((name) => name !== themeField)) {
      const source = readFileSync(path.join(fieldsDir, file), "utf8");
      expect(source, file).not.toMatch(rawColorLiteral);
    }

    const themeSource = readFileSync(path.join(fieldsDir, themeField), "utf8");
    const literals = [...themeSource.matchAll(new RegExp(rawColorLiteral, "g"))].map((match) =>
      match[0].toLowerCase(),
    );
    expect(literals.length, themeField).toBeGreaterThan(0);
    for (const literal of literals) {
      expect(["#000000", "#ffffff"], themeField).toContain(literal);
    }
  });
});

describe("split Puck editor modules use shared tokens", () => {
  const editorDir = path.join(root, "src/page-builder/editor");
  const editorFiles = readdirSync(editorDir)
    .filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name))
    .sort();
  const editorComponents = editorFiles.filter((name) => /\.tsx$/.test(name));
  const previewFrame = "editor-preview-frame.tsx";

  it("covers the moved editor modules", () => {
    expect(editorComponents).toEqual(
      expect.arrayContaining([
        "EditorNotices.tsx",
        "EditorPalette.tsx",
        "EditorToolbar.tsx",
        "HistoryPanel.tsx",
        "PageEditor.tsx",
        "TemplatePanel.tsx",
        "TemplatePicker.tsx",
        "ThemeKitPanel.tsx",
        "ThemeKitPicker.tsx",
        "UnpublishedChanges.tsx",
        "VersionHistory.tsx",
        previewFrame,
      ]),
    );
  });

  it("removes hardcoded palette utilities and raw colors from editor source", () => {
    for (const file of editorFiles) {
      const source = readFileSync(path.join(editorDir, file), "utf8");
      expect([...source.matchAll(fixedPaletteUtility)].map((match) => match[0]), file).toEqual([]);
      expect(source, file).not.toMatch(rawColorLiteral);
    }
  });

  it("keeps editor components on shared tokens while the preview stays storefront scoped", () => {
    for (const file of editorComponents.filter((name) => name !== previewFrame)) {
      const source = readFileSync(path.join(editorDir, file), "utf8");
      expect(source, `${file} should use --app-* variables`).toContain("var(--app-");
    }

    const preview = readFileSync(path.join(editorDir, previewFrame), "utf8");
    expect(preview).toContain("storefront-layout");
    expect(preview).toContain("app-light");
  });
});
