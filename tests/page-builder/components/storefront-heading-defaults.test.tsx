import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HeroSection from "@/page-builder/components/HeroSection";
import SplitHeroSection from "@/page-builder/components/SplitHeroSection";
import BannerContent from "@/page-builder/components/BannerContent";
import RichTextSection from "@/page-builder/components/RichTextSection";
import { SectionHeader } from "@/page-builder/extra/ui";

function markupElement(markup: string, selector: string) {
  const document = new DOMParser().parseFromString(markup, "text/html");
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Expected ${selector}`);
  return element;
}

const defaultHeroClasses = ["text-[1.75rem]", "sm:text-4xl", "lg:text-[2.5rem]", "font-bold"];
const expectHeroScale = (heading: Element) => {
  expect([...heading.classList]).toEqual(expect.arrayContaining(defaultHeroClasses));
  expect(heading.classList.contains("font-black")).toBe(false);
};

describe("shared storefront heading defaults", () => {
  it("uses the smaller responsive hero scale without changing merchant title, text, CTA or theme classes", () => {
    const html = renderToStaticMarkup(<HeroSection title="Tiêu đề cửa hàng" description="Mô tả đã chọn" buttonLabel="Xem sản phẩm" buttonHref="/collections/all" />);
    const h = markupElement(html, "h1");
    expectHeroScale(h);
    expect(h.textContent).toBe("Tiêu đề cửa hàng");
    expect(h.classList.contains("text-tenant-foreground")).toBe(true);
    expect(html).toContain("Mô tả đã chọn");
    expect(markupElement(html, "a").getAttribute("href")).toBe("/collections/all");
  });

  it("keeps split hero line breaks and chosen placement while reducing its default font sizes", () => {
    const html = renderToStaticMarkup(<SplitHeroSection title={"Nội dung\nCủa cửa hàng"} imagePosition="left" imageRatio="landscape" />);
    const h = markupElement(html, "h1");
    expectHeroScale(h);
    expect(h.classList.contains("whitespace-pre-line")).toBe(true);
    expect(h.textContent).toBe("Nội dung\nCủa cửa hàng");
    expect(html).toContain("lg:order-2");
    expect(html).toContain("lg:order-1");
  });

  it("uses the same scale for campaign hero titles and a restrained scale for inline banners", () => {
    const slide = { title: "Bộ sưu tập", ctaLabel: "Xem", ctaHref: "/collections/all" };
    expectHeroScale(markupElement(renderToStaticMarkup(<BannerContent layout="hero" slide={slide} />), "h2"));
    const heading = markupElement(renderToStaticMarkup(<BannerContent layout="inline" slide={slide} />), "h2");
    expect([...heading.classList]).toEqual(expect.arrayContaining(["text-xl", "sm:text-[1.375rem]", "font-bold"]));
  });

  it("leaves content and explicitly chosen advanced heading font family unchanged", () => {
    const html = renderToStaticMarkup(<RichTextSection title="Giới thiệu" content="Nội dung của chủ cửa hàng" />);
    const h = markupElement(html, "h2");
    expect([...h.classList]).toEqual(expect.arrayContaining(["text-xl", "sm:text-[1.375rem]", "font-bold"]));
    expect(html).toContain("Nội dung của chủ cửa hàng");
    const advanced = markupElement(renderToStaticMarkup(<SectionHeader title="Phong cách riêng" headingStyle="serif" />), "h2");
    expect(advanced.classList.contains("font-serif")).toBe(true);
    expect(advanced.classList.contains("text-2xl")).toBe(true);
    expect(advanced.classList.contains("sm:text-3xl")).toBe(true);
  });
});
