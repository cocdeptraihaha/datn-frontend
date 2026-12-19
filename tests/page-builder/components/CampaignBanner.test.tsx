import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import CampaignBanner from "@/page-builder/components/CampaignBanner";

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

  it("renders the first slide on the server without client-only controls", () => {
    const html = renderToString(<CampaignBanner slides={[slide()]} />);

    expect(html).toContain("Giảm giá 50%");
    expect(html).toContain("transition-transform");
    expect(html).not.toContain("Slide tiếp theo");
    expect(html).not.toContain("tablist");
  });

  it("renders every slide and controls on the server for multiple slides", () => {
    const html = renderToString(
      <CampaignBanner
        slides={[
          slide({ id: "server-a", title: "Server A" }),
          slide({ id: "server-b", title: "Server B" }),
        ]}
      />,
    );

    expect(html).toContain("Server A");
    expect(html).toContain("Server B");
    expect(html).toContain("Slide tiếp theo");

    const serverDocument = new DOMParser().parseFromString(html, "text/html");
    const liveRegion = serverDocument.querySelector('[aria-live="polite"]');
    expect(liveRegion?.textContent?.replace(/\s+/g, " ").trim()).toBe("Slide 1 trên 2");
    expect(serverDocument.querySelector('button[aria-label="Slide tiếp theo"]')).toBeTruthy();
  });

  it("renders the empty placeholder on the server for zero slides", () => {
    const html = renderToString(<CampaignBanner slides={[]} />);

    expect(html).toContain("Banner chiến dịch chưa có slide nào.");
    expect(html).not.toContain("Chiến dịch khuyến mãi");
  });

  it("hydrates server-rendered markup for the default motion state without warnings", async () => {
    const slides = [
      slide({ id: "hydrate-a", title: "Hydrate A", ctaHref: "", ctaLabel: "", desktopImage: null, mobileImage: null }),
      slide({ id: "hydrate-b", title: "Hydrate B", ctaHref: "", ctaLabel: "", desktopImage: null, mobileImage: null }),
    ];
    const container = document.createElement("div");
    container.innerHTML = renderToString(<CampaignBanner slides={slides} />);
    document.body.appendChild(container);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let root: { unmount: () => void } | null = null;

    try {
      await act(async () => {
        root = hydrateRoot(container, <CampaignBanner slides={slides} />);
      });

      const hydrationErrors = errorSpy.mock.calls
        .map((call) => call.map((argument) => String(argument)).join(" "))
        .filter((text) => /hydrat|did not match|server html/i.test(text));
      expect(hydrationErrors).toEqual([]);
      expect(container.textContent).toContain("Hydrate A");
      expect(container.querySelector('[aria-label="Slide tiếp theo"]')).toBeTruthy();
    } finally {
      if (root) {
        await act(async () => {
          root?.unmount();
        });
      }
      container.remove();
      errorSpy.mockRestore();
    }
  });

  it("disables slide transitions when reduced motion is requested", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    );

    try {
      const { container } = render(
        <CampaignBanner
          slides={[
            slide({ id: "m1", title: "Motion 1" }),
            slide({ id: "m2", title: "Motion 2" }),
          ]}
        />,
      );

      const track = container.querySelector('[style*="translateX"]');
      expect(track?.className).not.toContain("transition-transform");
      expect(track?.className).toContain("flex");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps slide transitions when reduced motion is disabled", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    );

    try {
      const { container } = render(
        <CampaignBanner
          slides={[
            slide({ id: "m-off-1", title: "Motion off 1" }),
            slide({ id: "m-off-2", title: "Motion off 2" }),
          ]}
        />,
      );

      const track = container.querySelector('[style*="translateX"]');
      expect(track?.className).toContain("transition-transform");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("wraps keyboard navigation and ignores arrows for a single slide", () => {
    const { rerender } = render(
      <CampaignBanner
        slides={[
          slide({ id: "kb-1", title: "Keyboard 1" }),
          slide({ id: "kb-2", title: "Keyboard 2" }),
          slide({ id: "kb-3", title: "Keyboard 3" }),
        ]}
      />,
    );

    const carousel = screen.getByLabelText("Chiến dịch khuyến mãi");
    fireEvent.keyDown(carousel, { key: "ArrowLeft" });
    expect(screen.getAllByRole("tab")[2].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(carousel, { key: "ArrowRight" });
    expect(screen.getAllByRole("tab")[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(carousel, { key: "Enter" });
    expect(screen.getAllByRole("tab")[0].getAttribute("aria-selected")).toBe("true");

    rerender(<CampaignBanner slides={[slide({ id: "kb-1", title: "Keyboard 1" })]} />);
    fireEvent.keyDown(screen.getByLabelText("Chiến dịch khuyến mãi"), { key: "ArrowRight" });
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText("Keyboard 1")).toBeTruthy();
  });

  it("clamps to the last remaining slide when slides shrink and clears controls at zero", () => {
    const { rerender, container } = render(
      <CampaignBanner
        slides={[
          slide({ id: "shrink-1", title: "Shrink 1" }),
          slide({ id: "shrink-2", title: "Shrink 2" }),
          slide({ id: "shrink-3", title: "Shrink 3" }),
        ]}
      />,
    );

    fireEvent.click(screen.getByLabelText("Slide tiếp theo"));
    fireEvent.click(screen.getByLabelText("Slide tiếp theo"));
    expect(screen.getAllByRole("tab")[2].getAttribute("aria-selected")).toBe("true");

    rerender(
      <CampaignBanner
        slides={[
          slide({ id: "shrink-1", title: "Shrink 1" }),
          slide({ id: "shrink-2", title: "Shrink 2" }),
        ]}
      />,
    );
    expect(screen.getAllByRole("tab")[1].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Shrink 2")).toBeTruthy();
    expect(screen.queryByText("Shrink 3")).toBeNull();

    rerender(<CampaignBanner slides={[]} />);
    expect(screen.getByText("Banner chiến dịch chưa có slide nào.")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(container.querySelector("section")).toBeNull();
  });
});
