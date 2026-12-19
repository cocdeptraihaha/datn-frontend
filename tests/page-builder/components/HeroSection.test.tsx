import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import HeroSection from "@/page-builder/components/HeroSection";

describe("HeroSection", () => {
  afterEach(() => cleanup());

  it("uses filled palette badge and readable foreground text", () => {
    const { container } = render(
      <HeroSection
        eyebrow="Bộ sưu tập mới"
        title="Tiêu đề hero"
        description="Mô tả hero"
        buttonLabel="Khám phá"
        buttonHref="/collections/new"
      />,
    );

    const badge = screen.getByText("Bộ sưu tập mới");
    expect(badge?.className).toContain("bg-tenant-accent");
    expect(badge?.className).toContain("text-tenant-accent-foreground");
    expect(badge?.className).not.toContain("bg-tenant-surface/80");
    expect(badge?.querySelector("svg")?.getAttribute("class")).toContain("shrink-0");

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.className).toContain("text-tenant-foreground");

    const description = screen.getByText("Mô tả hero");
    expect(description.className).toContain("text-tenant-foreground/80");
    expect(description.className).not.toContain("sf-muted");

    const cta = screen.getByText("Khám phá");
    expect(cta.className).toContain("bg-tenant-primary");
    expect(cta.className).toContain("text-tenant-primary-foreground");
    expect(cta.className).toContain("hover:bg-tenant-primary/90");
    expect(cta.className).toContain("focus-visible:ring-tenant-primary");
    expect(cta.className).toContain("focus-visible:ring-offset-tenant-surface");

    expect(container.innerHTML).not.toMatch(/rose-|sky-|amber-|emerald-|violet-/);
  });

  it("renders palette-following placeholder rings and filled brand icon", () => {
    const { container } = render(<HeroSection title="Tiêu đề" />);

    const section = container.querySelector("section");
    expect(section?.className).toContain("sf-hero");
    expect(section?.className).toContain("text-tenant-foreground");

    expect(container.querySelector(".border-tenant-foreground\\/20")).toBeTruthy();
    expect(container.querySelector(".border-tenant-foreground\\/15")).toBeTruthy();
    expect(container.querySelector(".bg-tenant-primary.text-tenant-primary-foreground")).toBeTruthy();
  });

  it("renders the hero image when provided", () => {
    const { container } = render(
      <HeroSection
        title="Tiêu đề"
        image={{
          mediaId: 1,
          alt: "Ảnh hero",
          media: { url: "http://cdn.test/hero.jpg", alt_text: "Ảnh hero", mime_type: "image/jpeg" },
        }}
      />,
    );

    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Ảnh hero");
  });

  it("uses mobile body text, spacing, and a full-width touch CTA", () => {
    const { container } = render(
      <HeroSection
        eyebrow="Bộ sưu tập mới"
        title="Tiêu đề hero"
        description="Mô tả hero"
        buttonLabel="Khám phá"
        buttonHref="/collections/new"
      />,
    );

    const grid = container.querySelector(".sf-hero .grid");
    expect(grid?.className).toContain("max-sm:p-5");
    expect(grid?.className).toContain("max-sm:gap-6");

    const description = screen.getByText("Mô tả hero");
    expect(description.className).toContain("max-sm:text-base");
    expect(description.className).toContain("break-words");

    const cta = screen.getByText("Khám phá");
    expect(cta.className).toContain("max-sm:min-h-12");
    expect(cta.className).toContain("max-sm:w-full");
    expect(cta.className).toContain("max-sm:justify-center");
    expect(cta.className).toContain("max-sm:text-base");
  });
});
