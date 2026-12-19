import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PromoBanner from "@/page-builder/components/PromoBanner";

describe("PromoBanner", () => {
  afterEach(() => cleanup());

  it("uses palette surface, foreground text and primary CTA states", () => {
    const { container } = render(
      <PromoBanner
        title="Tiêu đề promo"
        description="Mô tả promo"
        buttonLabel="Xem ngay"
        buttonHref="/collections/sale"
      />,
    );

    const section = container.querySelector("section");
    expect(section?.className).toContain("bg-tenant-surface");
    expect(section?.className).toContain("text-tenant-foreground");

    const description = screen.getByText("Mô tả promo");
    expect(description.className).toContain("text-tenant-foreground/80");
    expect(description.className).not.toContain("sf-muted");

    const cta = screen.getByText("Xem ngay");
    expect(cta.className).toContain("bg-tenant-primary");
    expect(cta.className).toContain("text-tenant-primary-foreground");
    expect(cta.className).toContain("hover:bg-tenant-primary/90");
    expect(cta.className).toContain("focus-visible:ring-tenant-primary");
    expect(cta.className).toContain("focus-visible:ring-offset-tenant-surface");
  });

  it("renders external links and hides invalid links", () => {
    const { rerender, container } = render(
      <PromoBanner title="Promo" buttonLabel="Mở" buttonHref="https://example.com" />,
    );

    const link = screen.getByText("Mở");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");

    rerender(<PromoBanner title="Promo" buttonLabel="Mở" buttonHref="javascript:alert(1)" />);
    expect(screen.queryByText("Mở")).toBeNull();
    expect(container.querySelectorAll("a")).toHaveLength(0);
  });
});
