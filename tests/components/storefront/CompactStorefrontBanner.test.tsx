import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CompactStorefrontBanner from "@/components/storefront/CompactStorefrontBanner";
import type { CampaignSlide } from "@/page-builder/types";

const slide = (overrides: Partial<CampaignSlide> = {}): CampaignSlide => ({
  id: "slide-1",
  preset: "discount",
  eyebrow: "Bộ sưu tập demo",
  title: "Bếp Nhà",
  ctaLabel: "Khám phá",
  ctaHref: "/collections/all",
  ...overrides,
});

describe("CompactStorefrontBanner mobile layout", () => {
  afterEach(() => cleanup());

  it("fits the typical label and CTA in one row with 14px text and 44px targets", () => {
    render(<CompactStorefrontBanner content={slide()} />);

    const label = screen.getByText("Bộ sưu tập demo · Bếp Nhà");
    const strip = label.closest("div");
    expect(strip?.className).toContain("px-4");
    expect(strip?.className).toContain("max-sm:min-h-11");
    expect(strip?.className).toContain("max-sm:py-0");
    expect(strip?.className).toContain("max-sm:text-sm");
    expect(strip?.className).not.toContain("max-sm:text-base");
    expect(label.parentElement?.className).toContain("min-w-0");
    expect(label.parentElement?.className).toContain("flex-wrap");
    expect(label.className).toContain("break-words");

    const cta = screen.getByRole("link", { name: "Khám phá" });
    expect(cta.className).toContain("max-sm:min-h-11");
    expect(cta.className).toContain("max-sm:min-w-11");
    expect(cta.className).not.toContain("max-sm:px-2");
  });

  it("keeps vertical padding without a CTA and still wraps longer text safely", () => {
    render(
      <CompactStorefrontBanner
        content={slide({
          eyebrow: "Bộ sưu tập demo rất dài để kiểm tra xuống dòng an toàn",
          title: "",
          ctaLabel: "",
        })}
      />,
    );

    const label = screen.getByText("Bộ sưu tập demo rất dài để kiểm tra xuống dòng an toàn");
    const strip = label.closest("div");
    expect(strip?.className).toContain("max-sm:py-2.5");
    expect(strip?.className).not.toContain("max-sm:py-0");
    expect(strip?.className).toContain("max-sm:min-h-11");
    expect(label.className).toContain("break-words");
    expect(label.className).toContain("max-w-full");
  });
});
