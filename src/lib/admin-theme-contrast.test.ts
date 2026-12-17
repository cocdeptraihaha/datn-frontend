// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/storefront-theme";

const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");

const extractTokens = (body: string): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    vars[match[1]] = match[2].toLowerCase();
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

const light = extractTokens(blockContaining("--app-card: #ffffff;"));
const dark = extractTokens(blockAfter('html[data-app-theme="dark"] {'));
const pinned = extractTokens(blockContaining("--color-slate-50: #f8fafc;"));
const scaleValue = (name: string): { light: string; dark: string } => {
  const match = css.match(
    new RegExp(`${name}:\\s*light-dark\\((#[0-9a-fA-F]{6}),\\s*(#[0-9a-fA-F]{6})\\)`),
  );
  if (!match) {
    throw new Error(`Scale token not found: ${name}`);
  }
  return { light: match[1].toLowerCase(), dark: match[2].toLowerCase() };
};
const slate500 = scaleValue("--color-slate-500");
const puck = extractTokens(blockContaining("--puck-color-surface:"));
const admin = extractTokens(blockContaining("--color-emerald-600:"));
const merchantLight = extractTokens(blockContaining("--app-muted-foreground: #5b6779;"));
const CREAM_SURFACE = "#f9f2e7";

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

describe("Merchant Admin and Puck Editor contrast tokens", () => {
  it("keeps admin surfaces readable in light mode", () => {
    assertContrast("light card text", light["--app-card-foreground"], light["--app-card"], 4.5);
    assertContrast("light placeholder", slate500.light, light["--app-card"], 4.5);
    // Shared root stays on the original storefront-safe muted ink.
    expect(light["--app-muted-foreground"]).toBe("#64748b");
    // Merchant-only light override clears 4.5:1 on its canvas.
    assertContrast("merchant muted text", merchantLight["--app-muted-foreground"], light["--app-card"], 4.5);
    assertContrast(
      "merchant muted text on canvas",
      merchantLight["--app-muted-foreground"],
      light["--app-canvas"],
      4.5,
    );
  });

  it("keeps admin surfaces readable in dark mode", () => {
    assertContrast("dark card text", dark["--app-card-foreground"], dark["--app-card"], 4.5);
    assertContrast("dark muted text", dark["--app-muted-foreground"], dark["--app-card"], 4.5);
    assertContrast("dark muted text on canvas", dark["--app-muted-foreground"], dark["--app-canvas"], 4.5);
    assertContrast("dark placeholder", slate500.dark, dark["--app-card"], 4.5);
    expect(pinned["--color-slate-500"]).toBe(slate500.light);
  });

  it("keeps the calm emerald accent readable on slate surfaces", () => {
    expect(admin["--color-emerald-600"], "admin emerald-600 override").toBeDefined();
    expect(admin["--color-emerald-700"], "admin emerald-700 override").toBeDefined();
    assertContrast("emerald-600 button text", "#ffffff", admin["--color-emerald-600"], 4.5);
    assertContrast("emerald-700 button text", "#ffffff", admin["--color-emerald-700"], 4.5);
    assertContrast("emerald-700 label on white", admin["--color-emerald-700"], "#ffffff", 4.5);
  });

  it("keeps Puck inspector labels, placeholders and controls readable on the light editor surface", () => {
    assertContrast("puck primary text", puck["--puck-color-text"], puck["--puck-color-surface"], 4.5);
    assertContrast("puck description on cream", puck["--color-slate-500"], CREAM_SURFACE, 4.5);
    assertContrast("puck subtle label on cream", puck["--color-slate-400"], CREAM_SURFACE, 4.5);
    expect(pinned["--color-slate-500"]).toBe("#64748b");
    expect(puck["--color-slate-500"]).toBe("#475569");
    assertContrast("puck secondary label", puck["--puck-color-text-secondary"], puck["--puck-color-surface"], 4.5);
    assertContrast("puck muted label", puck["--puck-color-text-muted"], puck["--puck-color-surface"], 4.5);
    assertContrast("puck subtle label", puck["--puck-color-text-subtle"], puck["--puck-color-surface"], 4.5);
    assertContrast("puck placeholder on canvas", puck["--puck-color-text-muted"], puck["--puck-canvas-preview-color-bg"], 4.5);
    assertContrast("puck interactive text", puck["--puck-color-interactive"], puck["--puck-color-surface"], 4.5);
    assertContrast("puck selected text", puck["--puck-color-interactive"], puck["--puck-color-interactive-soft"], 4.5);
    assertContrast("puck primary button text", "#ffffff", puck["--puck-color-interactive"], 4.5);
    assertContrast("puck inverse action bar text", "#ffffff", puck["--puck-color-surface-inverse"], 4.5);
    assertContrast("puck inverse hover", puck["--puck-color-interactive-inverse-hover"], puck["--puck-color-surface-inverse"], 3);
  });

  it("pins the editor frame to light neutrals without touching the storefront selector", () => {
    expect(css).toMatch(/\.puck-editor-surface\s*\{[\s\S]*color-scheme:\s*light/);
    expect(css).toMatch(/\.app-light,\s*\n\s*\.puck-editor-surface\s*\{\s*\n\s*color-scheme:\s*light/);
    expect(css).toMatch(
      /html\[data-app-theme="light"\] \.admin-shell\s*\{\s*--app-muted-foreground:\s*#5b6779/,
    );
    expect(css).not.toMatch(/\.puck-editor-surface[^}]*--tenant-primary/);
  });
});
