import type { CSSProperties } from "react";

/**
 * Storefront palette stored at `data.root.props.theme` of the published home
 * page. Only these five keys are supported; anything else is ignored.
 */
export type StorefrontTheme = {
  primary?: string;
  accent?: string;
  background?: string;
  surface?: string;
  foreground?: string;
};

export const storefrontThemeKeys = [
  "primary",
  "accent",
  "background",
  "surface",
  "foreground",
] as const;

export type StorefrontThemeKey = (typeof storefrontThemeKeys)[number];

/**
 * Baseline palette. It mirrors the values declared on `:root` in
 * `src/app/globals.css`, so a shop without a saved palette (or a partial one)
 * keeps the current look.
 */
export const storefrontThemeDefaults: Required<StorefrontTheme> = {
  primary: "#2563eb",
  accent: "#d97706",
  background: "#f7f8fa",
  surface: "#ffffff",
  foreground: "#0f172a",
};

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && HEX_COLOR.test(value.trim());

/**
 * Validates a palette read from Puck data. Unknown keys and values that are not
 * `#RRGGBB` are dropped. A palette without any valid key becomes `null`, which
 * callers treat as "use the defaults".
 */
export const parseStorefrontTheme = (value: unknown): StorefrontTheme | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const source = value as Record<string, unknown>;
  const theme: StorefrontTheme = {};

  for (const key of storefrontThemeKeys) {
    const raw = source[key];
    if (isHexColor(raw)) {
      theme[key] = raw.trim();
    }
  }

  return Object.keys(theme).length > 0 ? theme : null;
};

const linearChannel = (value: number) => {
  const normalized = value / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : Math.pow((normalized + 0.055) / 1.055, 2.4);
};

const relativeLuminance = (hex: string): number => {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);

  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
};

/** WCAG 2.1 contrast ratio between two `#RRGGBB` colors. */
export const contrastRatio = (a: string, b: string): number => {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);

  return (lighter + 0.05) / (darker + 0.05);
};

/** WCAG 2.1 minimum contrast for normal text. */
export const MIN_CONTRAST = 4.5;

/**
 * Picks the readable foreground for `background`: white first, then the dark
 * ink. Mid-tone backgrounds where neither reaches 4.5:1 fall back to true black,
 * which is the best available (and every mid-tone above ~#949494 still clears
 * the threshold with it).
 */
export const readableOn = (background: string): string => {
  if (contrastRatio(background, "#ffffff") >= MIN_CONTRAST) {
    return "#ffffff";
  }

  if (contrastRatio(background, "#0f172a") >= MIN_CONTRAST) {
    return "#0f172a";
  }

  return "#000000";
};

/**
 * CSS custom properties applied to the storefront wrapper (and the editor
 * preview canvas) so chrome, commerce routes and Puck blocks share one palette.
 *
 * Always emits the full token set: a partial palette is merged over the
 * defaults, so a missing token falls back to the baseline instead of leaking
 * another shop's value. Returns `undefined` when the value is not a usable
 * palette, which lets the `:root` defaults in globals.css apply unchanged.
 */
export const getStorefrontThemeStyle = (
  theme?: StorefrontTheme | null,
): CSSProperties | undefined => {
  const parsed = parseStorefrontTheme(theme);
  if (!parsed) {
    return undefined;
  }

  const palette = { ...storefrontThemeDefaults, ...parsed };
  const style: Record<string, string> = {
    "--tenant-primary": palette.primary,
    "--tenant-primary-foreground": readableOn(palette.primary),
    "--tenant-accent": palette.accent,
    "--tenant-accent-foreground": readableOn(palette.accent),
    "--tenant-background": palette.background,
    "--tenant-surface": palette.surface,
    "--tenant-foreground": palette.foreground,
  };

  return style as CSSProperties;
};