import { describe, expect, it } from "vitest";
import { getStorefrontThemeStyle, parseStorefrontTheme, themeContrastWarnings } from "./theme";

describe("storefront theme", () => {
  it("ignores invalid values and unknown keys", () => {
    expect(parseStorefrontTheme(null)).toBeNull();
    expect(parseStorefrontTheme({ primary: "blue" })).toBeNull();
    expect(parseStorefrontTheme({ primary: "#123456", nope: "#ffffff" })).toEqual({
      primary: "#123456",
    });
  });

  it("returns no overrides for an empty palette so the baseline styles apply", () => {
    expect(getStorefrontThemeStyle(null)).toBeUndefined();
  });

  it("merges a partial palette over the baseline defaults", () => {
    const style = getStorefrontThemeStyle({ primary: "#123456" }) as Record<string, string>;

    expect(style["--tenant-primary"]).toBe("#123456");
    expect(style["--tenant-primary-foreground"]).toBeDefined();
    expect(style["--tenant-background"]).toBe("#f7f8fa");
  });

  it("warns about low contrast pairs", () => {
    const warnings = themeContrastWarnings({ foreground: "#ffffff", background: "#ffffff" });

    expect(warnings.some((warning) => warning.label.includes("Màu chữ"))).toBe(true);
  });
});