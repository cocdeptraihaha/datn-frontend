import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CampaignBanner from "./CampaignBanner";

const slide = (overrides = {}) => ({
  id: "slide-1",
  preset: "discount" as const,
  eyebrow: "Ưu đãi",
  title: "Giảm giá 50%",
  description: "Mô tả chiến dịch",
  ctaLabel: "Mua ngay",
  ctaHref: "/sale",
  desktopImage: {
    mediaId: 1,
    alt: "Desktop",
    media: { url: "http://cdn.test/desktop.jpg", alt_text: "Desktop", mime_type: "image/jpeg" },
  },
  mobileImage: {
    mediaId: 2,
    alt: "Mobile",
    media: { url: "http://cdn.test/mobile.jpg", alt_text: "Mobile", mime_type: "image/jpeg" },
  },
  ...overrides,
});

describe("CampaignBanner", () => {
  afterEach(() => cleanup());

  it("renders a single slide without carousel controls", () => {
    render(<CampaignBanner slides={[slide()]} />);

    expect(screen.getByText("Giảm giá 50%")).toBeTruthy();
    expect(screen.getByText("Mua ngay")).toBeTruthy();
    expect(screen.queryByLabelText("Slide trước")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("renders hero layout class for side-by-side desktop", () => {
    const { container } = render(<CampaignBanner layout="hero" slides={[slide()]} />);

    expect(container.querySelector("[class*='lg:w-1/2']")).toBeTruthy();
  });

  it("switches slides with next/prev buttons and scoped keyboard arrows", () => {
    const { container } = render(
      <CampaignBanner
        slides={[
          slide({ id: "s1", title: "Slide 1" }),
          slide({ id: "s2", title: "Slide 2" }),
          slide({ id: "s3", title: "Slide 3" }),
        ]}
      />,
    );

    const carousel = screen.getByLabelText("Chiến dịch khuyến mãi");

    expect(screen.getByText("Slide 1")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Slide tiếp theo"));
    expect(screen.getByText("Slide 2")).toBeTruthy();

    fireEvent.keyDown(carousel, { key: "ArrowRight" });
    expect(screen.getByText("Slide 3")).toBeTruthy();
    fireEvent.keyDown(carousel, { key: "ArrowLeft" });
    expect(screen.getByText("Slide 2")).toBeTruthy();

    // Global arrow keys should not affect the carousel.
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(container.querySelector("[style*=\"translateX(-100%)\"]")).toBeTruthy();
  });

  it("jumps to a slide via dot indicators", () => {
    render(
      <CampaignBanner
        slides={[
          slide({ id: "s1", title: "A" }),
          slide({ id: "s2", title: "B" }),
        ]}
      />,
    );

    const dots = screen.getAllByRole("tab");
    expect(dots).toHaveLength(2);

    fireEvent.click(dots[1]);
    expect(screen.getByText("B")).toBeTruthy();
  });

  it("renders empty placeholder when no slides exist", () => {
    render(<CampaignBanner slides={[]} />);

    expect(screen.getByText("Banner chiến dịch chưa có slide nào.")).toBeTruthy();
  });

  it("skips CTA when href is invalid", () => {
    render(<CampaignBanner slides={[slide({ ctaHref: "javascript:alert(1)" })]} />);

    expect(screen.queryByText("Mua ngay")).toBeNull();
  });

  it("wraps CTA link for internal paths and external URLs", () => {
    const { container } = render(
      <CampaignBanner
        slides={[
          slide({ id: "cta-internal", ctaHref: "/sale" }),
          slide({ id: "cta-external", ctaHref: "https://example.com", ctaLabel: "External" }),
        ]}
      />,
    );

    const links = container.querySelectorAll("a");
    expect(links.length).toBeGreaterThanOrEqual(2);
  });

  it("renders every preset with shop palette tokens instead of hardcoded colors", () => {
    const presets = ["discount", "new", "bestseller", "trust", "seasonal"] as const;

    for (const preset of presets) {
      const { container, unmount } = render(<CampaignBanner slides={[slide({ preset })]} />);

      expect(container.innerHTML).not.toMatch(/rose-|sky-|amber-|emerald-|violet-/);
      const banner = container.querySelector(".sf-tint");
      expect(banner?.className).toContain("text-tenant-foreground");
      expect(container.querySelector(".bg-tenant-accent.text-tenant-accent-foreground")).toBeTruthy();
      expect(container.querySelector("a.bg-tenant-primary.text-tenant-primary-foreground")).toBeTruthy();
      unmount();
    }
  });

  it("preserves custom slide content for any preset", () => {
    render(
      <CampaignBanner
        slides={[
          slide({
            preset: "seasonal",
            eyebrow: "Tự nhập",
            title: "Tiêu đề riêng",
            description: "Mô tả riêng",
            ctaLabel: "Xem thêm",
          }),
        ]}
      />,
    );

    expect(screen.getByText("Tự nhập")).toBeTruthy();
    expect(screen.getByText("Tiêu đề riêng")).toBeTruthy();
    expect(screen.getByText("Mô tả riêng")).toBeTruthy();
    expect(screen.getByText("Xem thêm")).toBeTruthy();
  });

  it("falls back desktop image when mobile is missing", () => {
    const { container } = render(
      <CampaignBanner
        slides={[
          slide({
            id: "fallback",
            mobileImage: null,
          }),
        ]}
      />,
    );

    const images = container.querySelectorAll("img");
    expect(images.length).toBeGreaterThanOrEqual(1);
  });

  it("clamps active slide when slides shrink", () => {
    const { rerender } = render(
      <CampaignBanner
        slides={[
          slide({ id: "s1", title: "A" }),
          slide({ id: "s2", title: "B" }),
        ]}
      />,
    );

    fireEvent.click(screen.getByLabelText("Slide tiếp theo"));
    expect(screen.getByText("B")).toBeTruthy();

    rerender(<CampaignBanner slides={[slide({ id: "s1", title: "A" })]} />);
    expect(screen.getByText("A")).toBeTruthy();
  });

  it("honors alignment and ratio props", () => {
    const { container } = render(<CampaignBanner align="center" ratio="square" slides={[slide()]} />);

    expect(container.querySelector("[class*='text-center']")).toBeTruthy();
  });
});
