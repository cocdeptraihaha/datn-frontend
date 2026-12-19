// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/storefront-theme";

const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");

const extractTokens = (body: string): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    vars[match[1]] = match[2].trim().toLowerCase();
  }
  return vars;
};

const blockAfter = (selector: string): string => {
  const start = css.indexOf(selector);
  if (start === -1) {
    throw new Error(`Selector not found in globals.css: ${selector}`);
  }
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
};

const blockContaining = (marker: string): string => {
  const at = css.indexOf(marker);
  if (at === -1) {
    throw new Error(`Token not found in globals.css: ${marker}`);
  }
  const open = css.lastIndexOf("{", at);
  const close = css.indexOf("}", at);
  return css.slice(open + 1, close);
};

const light = extractTokens(blockAfter(":root,\n.storefront-layout,\n.app-light {"));
const dark = extractTokens(blockAfter('html[data-app-theme="dark"] {'));
const pinned = extractTokens(blockContaining("--color-slate-50: #f8fafc;"));
const adminShell = blockContaining("--color-emerald-600: #047857;");
const adminEmerald = extractTokens(adminShell);

const sharedTokens = [
  "--app-canvas",
  "--app-card",
  "--app-card-foreground",
  "--app-popover",
  "--app-popover-foreground",
  "--app-input",
  "--app-border",
  "--app-muted",
  "--app-muted-foreground",
  "--app-accent",
  "--app-accent-foreground",
  "--app-primary",
  "--app-primary-hover",
  "--app-primary-foreground",
  "--app-focus",
  "--app-overlay",
  "--app-danger",
  "--app-danger-bg",
  "--app-danger-border",
  "--app-success",
  "--app-success-bg",
  "--app-success-border",
  "--app-warning",
  "--app-warning-bg",
  "--app-warning-border",
  "--app-info",
  "--app-info-bg",
  "--app-info-border",
  "--app-sidebar",
  "--app-sidebar-foreground",
  "--app-sidebar-muted",
] as const;

const statusTokens = [
  { name: "danger", ink: "--app-danger", bg: "--app-danger-bg", border: "--app-danger-border" },
  { name: "success", ink: "--app-success", bg: "--app-success-bg", border: "--app-success-border" },
  { name: "warning", ink: "--app-warning", bg: "--app-warning-bg", border: "--app-warning-border" },
  { name: "info", ink: "--app-info", bg: "--app-info-bg", border: "--app-info-border" },
] as const;

const hex = (tokens: Record<string, string>, name: string): string => {
  const value = tokens[name];
  expect(value, `${name} token`).toBeDefined();
  expect(value, `${name} should be an opaque #RRGGBB color`).toMatch(/^#[0-9a-f]{6}$/);
  return value;
};

const assertContrast = (
  label: string,
  foreground: string | undefined,
  background: string | undefined,
  minimum: number,
) => {
  expect(foreground, `${label}: foreground token`).toBeDefined();
  expect(background, `${label}: background token`).toBeDefined();
  const ratio = contrastRatio(foreground as string, background as string);
  expect(
    ratio,
    `${label} (${foreground} on ${background}) is ${ratio.toFixed(2)}:1, needs ${minimum}:1`,
  ).toBeGreaterThanOrEqual(minimum);
};

const assertPaletteContrast = (label: string, tokens: Record<string, string>) => {
  const color = (name: string) => hex(tokens, name);

  assertContrast(`${label} card text`, color("--app-card-foreground"), color("--app-card"), 4.5);
  assertContrast(`${label} canvas text`, color("--app-card-foreground"), color("--app-canvas"), 4.5);
  assertContrast(`${label} muted surface text`, color("--app-card-foreground"), color("--app-muted"), 4.5);
  assertContrast(`${label} popover text`, color("--app-popover-foreground"), color("--app-popover"), 4.5);
  assertContrast(`${label} muted text on card`, color("--app-muted-foreground"), color("--app-card"), 4.5);
  assertContrast(`${label} muted text on canvas`, color("--app-muted-foreground"), color("--app-canvas"), 4.5);
  assertContrast(`${label} muted text on muted surface`, color("--app-muted-foreground"), color("--app-muted"), 4.5);
  assertContrast(`${label} accent ink`, color("--app-accent-foreground"), color("--app-accent"), 4.5);
  assertContrast(`${label} primary text`, color("--app-primary-foreground"), color("--app-primary"), 4.5);
  assertContrast(`${label} primary hover text`, color("--app-primary-foreground"), color("--app-primary-hover"), 4.5);
  assertContrast(`${label} primary ink on card`, color("--app-primary"), color("--app-card"), 4.5);
  assertContrast(`${label} primary ink on canvas`, color("--app-primary"), color("--app-canvas"), 4.5);
  assertContrast(`${label} sidebar text`, color("--app-sidebar-foreground"), color("--app-sidebar"), 4.5);
  assertContrast(`${label} sidebar muted text`, color("--app-sidebar-muted"), color("--app-sidebar"), 4.5);
  assertContrast(`${label} sidebar muted on muted`, color("--app-sidebar-muted"), color("--app-muted"), 4.5);

  for (const status of statusTokens) {
    assertContrast(`${label} ${status.name} ink on bg`, color(status.ink), color(status.bg), 4.5);
    assertContrast(`${label} ${status.name} ink on card`, color(status.ink), color("--app-card"), 4.5);
    assertContrast(`${label} ${status.name} ink on canvas`, color(status.ink), color("--app-canvas"), 4.5);
    assertContrast(`${label} ${status.name} border on bg`, color(status.border), color(status.bg), 3);
    assertContrast(`${label} ${status.name} border on card`, color(status.border), color("--app-card"), 3);
  }

  for (const surface of ["--app-card", "--app-canvas", "--app-muted"]) {
    assertContrast(`${label} input border on ${surface}`, color("--app-input"), color(surface), 3);
  }
  for (const surface of ["--app-card", "--app-canvas", "--app-sidebar"]) {
    assertContrast(`${label} focus ring on ${surface}`, color("--app-focus"), color(surface), 3);
  }
};

describe("Merchant Admin shared light/dark tokens", () => {
  it("defines every shared semantic token in both themes", () => {
    for (const token of sharedTokens) {
      expect(light[token], `light ${token}`).toBeDefined();
      expect(dark[token], `dark ${token}`).toBeDefined();
    }

    for (const token of sharedTokens.filter((name) => name !== "--app-overlay")) {
      expect(light[token], `light ${token}`).toMatch(/^#[0-9a-f]{6}$/);
      expect(dark[token], `dark ${token}`).toMatch(/^#[0-9a-f]{6}$/);
    }

    expect(light["--app-overlay"]).toMatch(/^rgba?\(/);
    expect(dark["--app-overlay"]).toMatch(/^rgba?\(/);
    expect(light["--app-canvas"]).not.toBe(dark["--app-canvas"]);
    expect(light["--app-card"]).not.toBe(dark["--app-card"]);
    expect(light["--app-sidebar"]).not.toBe(dark["--app-sidebar"]);
  });

  it("keeps light-mode text, controls and status inks readable", () => {
    assertPaletteContrast("light", light);
  });

  it("keeps dark-mode text, controls and status inks readable", () => {
    assertPaletteContrast("dark", dark);
  });

  it("keeps the calm emerald accent readable on merchant buttons", () => {
    const emerald600 = adminEmerald["--color-emerald-600"];
    const emerald700 = adminEmerald["--color-emerald-700"];
    expect(emerald600, "admin emerald-600 override").toBeDefined();
    expect(emerald700, "admin emerald-700 override").toBeDefined();
    assertContrast("emerald-600 button text", "#ffffff", emerald600, 4.5);
    assertContrast("emerald-700 button text", "#ffffff", emerald700, 4.5);
    assertContrast("emerald ink on card", emerald700, hex(light, "--app-card"), 4.5);
  });

  it("retains the storefront light scope and neutral scale fallback", () => {
    const slate500 = css.match(/--color-slate-500:\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/i);
    expect(slate500, "slate light-dark scale").not.toBeNull();
    expect(pinned["--color-slate-500"]).toBe(slate500?.[1].toLowerCase());
    expect(pinned["--color-white"]).toBe("#ffffff");
    expect(css).toMatch(/\.storefront-layout,\s*\n\s*\.app-light\s*\{[\s\S]*color-scheme:\s*light/);
    expect(css).toMatch(/\.storefront-layout\s*\{\s*\n\s*color-scheme:\s*light/);
    expect(blockAfter(":root,\n.storefront-layout,\n.app-light {")).toMatch(/color-scheme:\s*light/);
    expect(blockAfter('html[data-app-theme="dark"] {')).toMatch(/color-scheme:\s*dark/);
  });

  it("removes the fixed dark chrome and old global Puck editor rules", () => {
    expect(css).not.toMatch(/puck-editor-surface/);
    expect(css).not.toMatch(/--puck-color-/);
    expect(css).not.toMatch(/\.PuckPreview|\.PuckCanvas/);
    expect(css).not.toMatch(/app-chrome-dark/);
    expect(css).not.toMatch(/html\[data-app-theme="light"\]\s+\.admin-shell/);
  });

  it("uses shared shell tokens and scopes dark bg-white away from storefront", () => {
    expect(adminShell).toMatch(/background-color:\s*var\(--app-canvas\)/);
    expect(adminShell).toMatch(/color:\s*var\(--app-card-foreground\)/);
    expect(css).not.toMatch(/html\[data-app-theme="dark"\]\s+\.bg-white/);
    expect(css).toMatch(/html\[data-app-theme="dark"\]\s+\.app-layout\s+\.bg-white/);
    expect(css).toMatch(/\.storefront-layout\s+\.bg-white/);
    expect(css).toMatch(/\.app-light\s+\.bg-white/);
    expect(css).not.toMatch(/#0a0f14/);
  });

  it("wires Tailwind semantic aliases to the shared app tokens used by shell and form modules", () => {
    const aliases: Array<[string, string]> = [
      ["primary", "--app-primary"],
      ["primary-foreground", "--app-primary-foreground"],
      ["ring", "--app-focus"],
      ["card", "--app-card"],
      ["card-foreground", "--app-card-foreground"],
      ["popover", "--app-popover"],
      ["popover-foreground", "--app-popover-foreground"],
      ["border", "--app-border"],
      ["input", "--app-input"],
      ["muted", "--app-muted"],
      ["muted-foreground", "--app-muted-foreground"],
      ["accent", "--app-accent"],
      ["accent-foreground", "--app-accent-foreground"],
      ["admin-canvas", "--app-canvas"],
      ["admin-sidebar", "--app-sidebar"],
      ["admin-sidebar-foreground", "--app-sidebar-foreground"],
      ["admin-sidebar-muted", "--app-sidebar-muted"],
      ["admin-border", "--app-border"],
      ["admin-grid", "--app-grid"],
      ["sidebar", "--app-sidebar"],
      ["sidebar-foreground", "--app-sidebar-foreground"],
      ["sidebar-muted", "--app-sidebar-muted"],
      ["overlay", "--app-overlay"],
      ["danger", "--app-danger"],
      ["danger-bg", "--app-danger-bg"],
      ["danger-border", "--app-danger-border"],
      ["success", "--app-success"],
      ["success-bg", "--app-success-bg"],
      ["success-border", "--app-success-border"],
      ["warning", "--app-warning"],
      ["warning-bg", "--app-warning-bg"],
      ["warning-border", "--app-warning-border"],
      ["info", "--app-info"],
      ["info-bg", "--app-info-bg"],
      ["info-border", "--app-info-border"],
    ];

    for (const [alias, token] of aliases) {
      expect(css, `--color-${alias}`).toMatch(
        new RegExp(`--color-${alias}\\s*:\\s*var\\(${token}\\)\\s*;`),
      );
    }

    expect(css).toMatch(
      /\.app-layout :where\(input, textarea, select\)::placeholder\s*\{[^}]*color:\s*var\(--app-muted-foreground\)/,
    );
    expect(css).toMatch(/\.admin-shell ::selection\s*\{[^}]*var\(--app-primary\)/);
  });
});
