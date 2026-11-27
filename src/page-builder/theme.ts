import {
  contrastRatio,
  getStorefrontThemeStyle,
  parseStorefrontTheme,
  type StorefrontTheme,
} from "@/lib/storefront-theme";

export type { StorefrontTheme } from "@/lib/storefront-theme";
export { contrastRatio, getStorefrontThemeStyle, parseStorefrontTheme };

export const themeKeys = ["primary", "accent", "background", "surface", "foreground"] as const;

export const themeKeyLabels: Record<(typeof themeKeys)[number], string> = {
  primary: "Màu thương hiệu",
  accent: "Màu nhấn",
  background: "Nền trang",
  surface: "Nền thẻ",
  foreground: "Màu chữ",
};

export const themeContrastWarnings = (
  theme?: StorefrontTheme | null,
): { label: string; ratio: number }[] => {
  const parsed = parseStorefrontTheme(theme);
  if (!parsed) {
    return [];
  }

  const warnings: { label: string; ratio: number }[] = [];
  const check = (label: string, fg?: string, bg?: string) => {
    if (fg && bg) {
      const ratio = contrastRatio(fg, bg);
      if (ratio < 4.5) {
        warnings.push({ label, ratio });
      }
    }
  };

  check("Màu chữ / Nền trang", parsed.foreground, parsed.background);
  check("Màu thương hiệu / Nền trang", parsed.primary, parsed.background);

  return warnings;
};