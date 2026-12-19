import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import BannerContent from "@/page-builder/components/BannerContent";
import type { CampaignSlide } from "@/page-builder/types";

const baseSlide = (overrides: Partial<CampaignSlide> = {}): CampaignSlide => ({
  id: "slide-1",
  preset: "discount",
  eyebrow: "Ưu đãi",
  title: "Giảm giá 50%",
  description: "Mô tả chiến dịch",
  ctaLabel: "Mua ngay",
  ctaHref: "/sale",
  ...overrides,
});

describe("BannerContent", () => {
  afterEach(() => cleanup());

  it("uses shop palette tokens for all presets in both render modes", () => {
    const presets = ["discount", "new", "bestseller", "trust", "seasonal"] as const;

    for (const tenantStyle of [false, true]) {
      for (const preset of presets) {
        const { container, unmount } = render(
          <BannerContent slide={baseSlide({ preset })} tenantStyle={tenantStyle} />,
        );

        expect(container.innerHTML).not.toMatch(/rose-|sky-|amber-|emerald-|violet-/);
        const banner = container.querySelector(".sf-tint");
        expect(banner?.className).toContain("text-tenant-foreground");

        const eyebrow = screen.getByText("Ưu đãi");
        expect(eyebrow.className).toContain("bg-tenant-accent");
        expect(eyebrow.className).toContain("text-tenant-accent-foreground");

        const cta = screen.getByText("Mua ngay");
        expect(cta.className).toContain("bg-tenant-primary");
        expect(cta.className).toContain("text-tenant-primary-foreground");
        expect(cta.className).toContain("focus-visible:ring-tenant-primary");
        expect(cta.className).toContain("focus-visible:ring-offset-tenant-surface");

        const description = screen.getByText("Mô tả chiến dịch");
        expect(description.className).toContain("text-tenant-foreground/80");

        unmount();
      }
    }
  });

  it("preserves merchant content and falls back to a default title", () => {
    const { container, rerender } = render(
      <BannerContent slide={baseSlide({ eyebrow: "Tùy chỉnh", title: "Tiêu đề riêng", ctaLabel: "Xem thêm" })} />,
    );

    expect(screen.getByText("Tùy chỉnh")).toBeTruthy();
    expect(screen.getByText("Tiêu đề riêng")).toBeTruthy();
    expect(screen.getByText("Xem thêm")).toBeTruthy();
    expect(container.querySelector("a.bg-tenant-primary")).toBeTruthy();

    rerender(<BannerContent slide={baseSlide({ title: "", eyebrow: "", description: "", ctaLabel: "" })} />);
    expect(screen.getByText("Chiến dịch")).toBeTruthy();
  });

  it("uses mobile body text and a full-width touch CTA", () => {
    render(<BannerContent slide={baseSlide({ eyebrow: "Ưu đãi dài để kiểm tra xuống dòng" })} />);

    const eyebrow = screen.getByText("Ưu đãi dài để kiểm tra xuống dòng");
    expect(eyebrow.className).toContain("max-w-full");
    expect(eyebrow.className).toContain("break-words");

    const description = screen.getByText("Mô tả chiến dịch");
    expect(description.className).toContain("max-sm:text-base");
    expect(description.className).toContain("break-words");

    const cta = screen.getByText("Mua ngay");
    expect(cta.className).toContain("max-sm:min-h-12");
    expect(cta.className).toContain("max-sm:w-full");
    expect(cta.className).toContain("max-sm:justify-center");
    expect(cta.className).toContain("max-sm:text-base");
  });
});
