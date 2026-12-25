import { createElement, type ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MarketingPage from "@/app/(marketing)/page";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => createElement("img", { src, alt }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; className?: string; "aria-label"?: string }) => createElement("a", { href, ...props }, children),
}));

afterEach(cleanup);

const DEMO_STORE = "https://nep-nha-qa17.tenantify.id.vn";

describe("Tenantify public landing", () => {
  it("presents the three customer-facing feature groups without internal platform or technical environment copy", () => {
    render(<MarketingPage />);
    expect(screen.getByRole("heading", { level: 1, name: /Mở cửa hàng online/ })).toBeTruthy();
    for (const title of ["Tùy chỉnh giao diện", "Quản lý cửa hàng", "Tích hợp thanh toán đơn giản"]) {
      expect(screen.getByRole("heading", { level: 3, name: title })).toBeTruthy();
    }
    expect(document.body.textContent).not.toMatch(/sandbox|superadmin|quản trị nền tảng|KIN Audio/i);
  });

  it("links to the verified public storefront, catalog, and product, and existing merchant authentication", () => {
    render(<MarketingPage />);
    const links = screen.getAllByRole("link");
    const hrefs = links.map((link) => link.getAttribute("href"));
    expect(hrefs).toContain(`${DEMO_STORE}/`);
    expect(hrefs).toContain(`${DEMO_STORE}/collections/all`);
    expect(hrefs).toContain(`${DEMO_STORE}/products/chao-chong-dinh-da-may-26cm`);
    expect(hrefs).toContain("/auth/login");
    expect(hrefs).toContain("/auth/register");
    expect(hrefs.some((href) => /platform\.|\/superadmin/.test(href ?? ""))).toBe(false);
    for (const link of links.filter((item) => item.getAttribute("href")?.startsWith(DEMO_STORE))) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
    for (const anchor of hrefs.filter((href) => href?.startsWith("#"))) {
      expect(document.getElementById(anchor!.slice(1))).not.toBeNull();
    }
  });

  it("uses the actual captured storefront, catalog and customer-facing tool views instead of fictional product cards", () => {
    render(<MarketingPage />);
    const sources = screen.getAllByRole("img").map((image) => image.getAttribute("src"));
    expect(sources).toEqual(expect.arrayContaining([
      "/marketing/landing-demo-storefront.jpg",
      "/marketing/landing-demo-catalog.jpg",
      "/marketing/landing-demo-editor.jpg",
      "/marketing/landing-demo-products.jpg",
      "/marketing/landing-demo-payment.jpg",
    ]));
    expect(sources).not.toContain("/marketing/tenantify-studio.webp");
  });
});
