import { describe, expect, it } from "vitest";
import {
  MIN_CONTRAST,
  contrastRatio,
  getStorefrontThemeStyle,
  isHexColor,
  parseStorefrontTheme,
  readableOn,
  storefrontThemeDefaults,
} from "./storefront-theme";

describe("parseStorefrontTheme", () => {
  it("returns null for non-objects and palettes without a valid key", () => {
    expect(parseStorefrontTheme(null)).toBeNull();
    expect(parseStorefrontTheme(undefined)).toBeNull();
    expect(parseStorefrontTheme("nope")).toBeNull();
    expect(parseStorefrontTheme([1, 2, 3])).toBeNull();
    expect(parseStorefrontTheme({})).toBeNull();
    expect(parseStorefrontTheme({ primary: "blue" })).toBeNull();
    expect(parseStorefrontTheme({ primary: "#12345" })).toBeNull();
    expect(parseStorefrontTheme({ unknown: "#112233" })).toBeNull();
  });

  it("keeps only supported #RRGGBB keys and trims them", () => {
    expect(
      parseStorefrontTheme({
        primary: " #ff0000 ",
        accent: "#00ff00",
        brand: "#0000ff",
        background: "#123456",
        surface: "not-a-color",
        foreground: "#abcdef",
      }),
    ).toEqual({
      primary: "#ff0000",
      accent: "#00ff00",
      background: "#123456",
      foreground: "#abcdef",
    });
  });

  it("accepts a partial palette", () => {
    expect(parseStorefrontTheme({ primary: "#abcdef" })).toEqual({ primary: "#abcdef" });
  });
});
describe("isHexColor", () => {
  it("only accepts six digit hex colors", () => {
    expect(isHexColor("#000000")).toBe(true);
    expect(isHexColor("#A1B2C3")).toBe(true);
    expect(isHexColor("#abc")).toBe(false);
    expect(isHexColor("transparent")).toBe(false);
    expect(isHexColor(123)).toBe(false);
  });
});

describe("contrast helpers", () => {
  it("matches the WCAG extremes", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("picks the readable foreground for each background", () => {
    expect(readableOn("#ffffff")).toBe("#0f172a");
    expect(readableOn("#000000")).toBe("#ffffff");
  });

  it("falls back to true black on mid-tones where white and slate fall short", () => {
    // #008000 reaches ~5.1:1 with white, so white still wins.
    expect(readableOn("#008000")).toBe("#ffffff");
    // #7f7f7f is ~4.0:1 with white and ~3.9:1 with slate ink: true black wins.
    expect(readableOn("#7f7f7f")).toBe("#000000");
    expect(contrastRatio("#7f7f7f", "#000000")).toBeGreaterThan(MIN_CONTRAST);
  });
});
describe("getStorefrontThemeStyle", () => {
  it("returns undefined when there is no usable palette", () => {
    expect(getStorefrontThemeStyle(null)).toBeUndefined();
    expect(getStorefrontThemeStyle({})).toBeUndefined();
  });

  it("emits every token so partial palettes fall back to the defaults", () => {
    const style = getStorefrontThemeStyle({ primary: "#16a34a" }) as Record<string, string>;

    expect(style["--tenant-primary"]).toBe("#16a34a");
    expect(style["--tenant-background"]).toBe(storefrontThemeDefaults.background);
    expect(style["--tenant-surface"]).toBe(storefrontThemeDefaults.surface);
    expect(style["--tenant-foreground"]).toBe(storefrontThemeDefaults.foreground);
    expect(style["--tenant-accent"]).toBe(storefrontThemeDefaults.accent);
  });

  it("derives contrasting foregrounds for buttons and links", () => {
    const light = getStorefrontThemeStyle({ primary: "#ffffff" }) as Record<string, string>;
    const dark = getStorefrontThemeStyle({ primary: "#111111" }) as Record<string, string>;

    expect(light["--tenant-primary-foreground"]).toBe("#0f172a");
    expect(dark["--tenant-primary-foreground"]).toBe("#ffffff");
    expect(dark["--tenant-accent-foreground"]).toBeTruthy();
  });

  it("ignores unsupported or malformed values inside a valid palette", () => {
    const style = getStorefrontThemeStyle({
      primary: "#123456",
      surface: "#zzzzzz",
    }) as Record<string, string>;

    expect(style["--tenant-surface"]).toBe(storefrontThemeDefaults.surface);
  });
});