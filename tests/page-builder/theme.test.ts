import { describe, expect, it } from "vitest";
import { themeContrastWarnings } from "@/page-builder/theme";

describe("themeContrastWarnings", () => {
  it("warns about low contrast foreground/background pairs", () => {
    const warnings = themeContrastWarnings({ foreground: "#ffffff", background: "#ffffff" });

    expect(warnings.some((warning) => warning.label.includes("Màu chữ"))).toBe(true);
  });

  it("warns about low contrast brand colours on the page background", () => {
    const warnings = themeContrastWarnings({ primary: "#eeeeee", background: "#ffffff" });

    expect(warnings.some((warning) => warning.label.includes("Màu thương hiệu"))).toBe(true);
  });

  it("returns no warnings for a readable palette or an empty one", () => {
    expect(
      themeContrastWarnings({
        foreground: "#0f172a",
        background: "#ffffff",
        primary: "#2563eb",
      }),
    ).toEqual([]);
    expect(themeContrastWarnings(null)).toEqual([]);
    expect(themeContrastWarnings({ primary: "#2563eb" })).toEqual([]);
  });
});
