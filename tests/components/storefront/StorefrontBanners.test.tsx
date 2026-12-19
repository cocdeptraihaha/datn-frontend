import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontBanner, StorefrontBannerPlacement } from "@/page-builder/types";
import { StorefrontThemeProvider } from "@/components/storefront/StorefrontThemeProvider";
import StorefrontBanners from "@/components/storefront/StorefrontBanners";

const banner = (overrides: Partial<StorefrontBanner> & { placement?: StorefrontBannerPlacement } = {}) => {
  const { content: contentOverride, ...restOverrides } = overrides;
  return {
    id: "b1",
    placement: "below-header" as const,
    categorySlug: undefined,
    delay: 0,
    content: {
      preset: "discount" as const,
      title: "Sale",
      ctaLabel: "Mua",
      ctaHref: "/sale",
      ...(contentOverride ?? {}),
    },
    ...restOverrides,
  };
};

describe("StorefrontBanners", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it("renders matching placement banners", async () => {
    render(
      <StorefrontBanners
        placement="below-header"
        banners={[banner(), banner({ id: "b2", placement: "footer" })]}
        shop="shop-1"
      />,
    );

    await waitFor(() => expect(screen.getByText("Sale")).toBeTruthy());
  });

  it("renders above/below-header as a compact announcement strip", async () => {
    render(
      <StorefrontBanners
        placement="above-header"
        banners={[banner({ placement: "above-header", content: { eyebrow: "Hôm nay", title: "Miễn phí vận chuyển" } })]}
        shop="shop-1"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Hôm nay/)).toBeTruthy();
      expect(screen.getByText(/Miễn phí vận chuyển/)).toBeTruthy();
      expect(screen.getByText("Mua")).toBeTruthy();
    });

    const strip = screen.getByText(/Hôm nay/).closest("div");
    expect(strip?.className).toContain("max-sm:min-h-11");
    expect(strip?.className).toContain("max-sm:py-0");
    expect(strip?.className).toContain("max-sm:text-sm");
    const cta = screen.getByText("Mua");
    expect(cta.className).toContain("max-sm:min-h-11");
    expect(cta.className).toContain("max-sm:min-w-11");
    expect(cta.className).not.toContain("max-sm:px-2");
  });

  it("filters category banners by slug", async () => {
    render(
      <StorefrontBanners
        placement="category"
        banners={[
          banner({ placement: "category", categorySlug: "ao-thun" }),
          banner({ id: "b2", placement: "category", categorySlug: "quan-jean" }),
          banner({ id: "b3", placement: "category" }),
        ]}
        shop="shop-1"
        categorySlug="ao-thun"
      />,
    );

    await waitFor(() => expect(screen.getAllByText("Sale")).toHaveLength(2));
  });

  it("excludes interactive overlays when requested", () => {
    render(
      <StorefrontBanners
        placement="popup"
        banners={[banner({ placement: "popup" })]}
        shop="shop-1"
        excludeInteractive
      />,
    );

    expect(screen.queryByText("Sale")).toBeNull();
  });

  it("shows only one popup at a time", async () => {
    render(
      <StorefrontBanners
        placement="popup"
        banners={[
          banner({ placement: "popup", delay: 0, id: "p1" }),
          banner({ placement: "popup", delay: 0, id: "p2" }),
        ]}
        shop="shop-1"
      />,
    );

    await waitFor(() => expect(screen.queryAllByText("Sale")).toHaveLength(1));
  });

  it("closes popup on Escape and records session", async () => {
    render(
      <StorefrontBanners
        placement="popup"
        banners={[banner({ placement: "popup", delay: 0, id: "p1" })]}
        shop="shop-1"
      />,
    );

    await waitFor(() => expect(screen.getByText("Sale")).toBeTruthy());

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByText("Sale")).toBeNull());
    expect(window.sessionStorage.getItem("storefront-banner-shop-1-p1")).toBe("1");
  });

  it("applies the tenant palette to the portalled popup", async () => {
    render(
      <StorefrontThemeProvider
        theme={{ primary: "#0f766e", accent: "#b45309", surface: "#fffdf8", foreground: "#111827" }}
        banners={[]}
      >
        <StorefrontBanners
          placement="popup"
          banners={[banner({ placement: "popup", delay: 0, id: "p1" })]}
          shop="shop-1"
        />
      </StorefrontThemeProvider>,
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog.style.getPropertyValue("--tenant-primary")).toBe("#0f766e");
    expect(dialog.style.getPropertyValue("--tenant-primary-foreground")).toBe("#ffffff");
    expect(dialog.style.getPropertyValue("--tenant-accent")).toBe("#b45309");
    expect(dialog.style.getPropertyValue("--tenant-accent-foreground")).toBeTruthy();
    expect(dialog.style.getPropertyValue("--tenant-surface")).toBe("#fffdf8");
    expect(dialog.style.getPropertyValue("--tenant-foreground")).toBe("#111827");
    expect(dialog.className).toContain("text-tenant-foreground");
    expect(screen.getByRole("button", { name: "Đóng" }).className).toContain("bg-tenant-surface");
  });
});
