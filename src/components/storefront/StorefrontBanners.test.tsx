import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontBanner, StorefrontBannerPlacement } from "@/page-builder/types";
import StorefrontBanners from "./StorefrontBanners";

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
});
