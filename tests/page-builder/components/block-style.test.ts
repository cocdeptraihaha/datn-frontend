import { describe, expect, it } from "vitest";
import { themeKeys } from "@/page-builder/theme";
import {
  blockAlignmentOptions,
  blockColorOptions,
  blockSizeOptions,
  blockSpacingOptions,
  blockStyleClassName,
  blockStyleDefaults,
  blockStyleFields,
} from "@/page-builder/components/block-style";

describe("shared block style helper", () => {
  it("keeps defaults visually neutral and exposes every control", () => {
    expect(blockStyleDefaults()).toEqual({
      spacing: "none",
      alignment: "left",
      size: "md",
      color: "default",
      visibility: { mobile: true, tablet: true, desktop: true },
    });
    expect(blockStyleClassName(blockStyleDefaults())).toBe("");
    expect(blockStyleClassName()).toBe("");

    for (const key of ["spacing", "alignment", "size", "color", "visibility"]) {
      expect(blockStyleFields[key as keyof typeof blockStyleFields]).toBeTruthy();
    }
  });

  it("offers the shared spacing, alignment and size choices", () => {
    expect(blockSpacingOptions.map((option) => option.value)).toEqual([
      "none",
      "sm",
      "md",
      "lg",
    ]);
    expect(blockAlignmentOptions.map((option) => option.value)).toEqual([
      "left",
      "center",
      "right",
    ]);
    expect(blockSizeOptions.map((option) => option.value)).toEqual(["md", "sm", "lg"]);
    expect(blockSizeOptions[0]?.value).toBe(blockStyleDefaults().size);
  });

  it("offers every shop palette token plus the default", () => {
    expect(blockColorOptions).toEqual([
      { label: "Mặc định", value: "default" },
      ...themeKeys.map((key) => expect.objectContaining({ value: key })),
    ]);
  });

  it("resolves spacing, alignment, size and palette color classes", () => {
    expect(blockStyleClassName({ spacing: "sm" })).toContain("p-3");
    expect(blockStyleClassName({ spacing: "md" })).toContain("p-5");
    expect(blockStyleClassName({ spacing: "lg" })).toContain("p-8");
    expect(blockStyleClassName({ alignment: "center" })).toContain("text-center");
    expect(blockStyleClassName({ alignment: "right" })).toContain("text-right");
    expect(blockStyleClassName({ alignment: "left" })).toBe("");
    expect(blockStyleClassName({ size: "sm" })).toContain("text-sm");
    expect(blockStyleClassName({ size: "lg" })).toContain("text-lg");
    expect(blockStyleClassName({ size: "md" })).toBe("");

    expect(blockStyleClassName({ color: "primary" })).toContain("bg-tenant-primary/10");
    expect(blockStyleClassName({ color: "accent" })).toContain("bg-tenant-accent/10");
    expect(blockStyleClassName({ color: "background" })).toContain("bg-tenant-background");
    expect(blockStyleClassName({ color: "surface" })).toContain("bg-tenant-surface");
    expect(blockStyleClassName({ color: "foreground" })).toContain("bg-tenant-foreground/10");
    expect(blockStyleClassName({ color: "default" })).toBe("");
  });

  it("maps responsive visibility to breakpoint-only hidden classes", () => {
    expect(blockStyleClassName({ visibility: { mobile: false } })).toContain("max-sm:hidden");
    expect(blockStyleClassName({ visibility: { tablet: false } })).toContain("sm:max-lg:hidden");
    expect(blockStyleClassName({ visibility: { desktop: false } })).toContain("lg:hidden");

    const className = blockStyleClassName({
      visibility: { mobile: false, tablet: false, desktop: false },
    });
    expect(className).toContain("max-sm:hidden");
    expect(className).toContain("sm:max-lg:hidden");
    expect(className).toContain("lg:hidden");

    expect(
      blockStyleClassName({ visibility: { mobile: true, tablet: true, desktop: true } }),
    ).toBe("");
  });
});
