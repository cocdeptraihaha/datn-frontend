import type { ReactNode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { Config, Data } from "@puckeditor/core";
import { Render } from "@puckeditor/core/rsc";
import { afterEach, describe, expect, it, vi } from "vitest";
import { puckConfig } from "@/page-builder/config/puck.config";
import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import { getStorefrontThemeStyle, parseStorefrontTheme } from "@/page-builder/theme";
import type { SitePageData } from "@/page-builder/types";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";

vi.mock("next/link", () => ({
  default: (props: { children?: ReactNode; href: string } & Record<string, unknown>) => {
    const { children, ...rest } = props;
    return <a {...rest}>{children}</a>;
  },
}));

const shopTheme = {
  primary: "#047857",
  accent: "#b45309",
  background: "#fefce8",
  surface: "#ffffff",
  foreground: "#0f172a",
};

const shopFixture = {
  content: [
    {
      type: "HeroSection",
      props: {
        id: "hero-1",
        eyebrow: "Cửa hàng thử",
        title: "Tiêu đề cửa hàng",
        description: "Mô tả cửa hàng",
        buttonLabel: "Xem sản phẩm",
        buttonHref: "/collections/all",
        image: null,
      },
    },
    {
      type: "GridSection",
      props: {
        id: "grid-1",
        preset: "halves",
        gap: "md",
        padding: "none",
        align: "stretch",
        maxWidth: "full",
        spans: { column1: { desktop: 4 }, column2: { desktop: 8 } },
        column1: [
          {
            type: "IconCard",
            props: {
              id: "card-1",
              icon: "star",
              iconImage: null,
              title: "Thẻ trái",
              description: "Mô tả thẻ",
              href: "/pricing",
            },
          },
        ],
        column2: [
          {
            type: "FaqSection",
            props: {
              id: "faq-slot",
              title: "FAQ trong lưới",
              openFirst: true,
              items: [{ question: "Hỏi trong lưới?", answer: "Đáp trong lưới" }],
            },
          },
        ],
      },
    },
    {
      type: "CampaignBanner",
      props: {
        id: "campaign-1",
        layout: "inline",
        align: "left",
        ratio: "auto",
        slides: [
          {
            id: "slide-a",
            preset: "discount",
            eyebrow: "Ưu đãi",
            title: "Khuyến mãi A",
            description: "Mô tả A",
            ctaLabel: "Mua A",
            ctaHref: "/sale",
          },
          {
            id: "slide-b",
            preset: "new",
            eyebrow: "Mới",
            title: "Khuyến mãi B",
            description: "Mô tả B",
            ctaLabel: "Mua B",
            ctaHref: "/new",
          },
        ],
      },
    },
    {
      type: "PromoBanner",
      props: {
        id: "promo-1",
        title: "Banner hành động",
        description: "Mô tả promo",
        buttonLabel: "Xem ngay",
        buttonHref: "/collections/sale",
        image: null,
        align: "left",
      },
    },
    {
      type: "RichTextSection",
      props: { id: "rich-1", title: "Giới thiệu", content: "Nội dung giới thiệu" },
    },
    {
      type: "FaqCategories",
      props: {
        id: "faq-categories",
        title: "Câu hỏi theo nhóm",
        description: "Mô tả FAQ",
        openFirst: true,
        categories: [
          {
            name: "Giao hàng",
            items: [{ question: "Giao trong bao lâu?", answer: "2-3 ngày" }],
          },
          {
            name: "Đổi trả",
            items: [{ question: "Đổi trong bao lâu?", answer: "7 ngày" }],
          },
        ],
      },
    },
  ],
  root: { props: { title: "Cửa hàng thử", theme: shopTheme } },
} as unknown as SitePageData;

const legacyFixture = {
  content: [
    { type: "FaqSection", props: { id: "faq-old", title: "FAQ cũ" } },
    {
      type: "GridSection",
      props: {
        id: "grid-old",
        preset: "halves",
        column1: [
          {
            type: "RichTextSection",
            props: { id: "column-old", title: "Cột cũ", content: "Nội dung cột" },
          },
        ],
      },
    },
    { type: "CampaignBanner", props: { id: "banner-old", layout: "inline", slides: [] } },
  ],
  root: { props: {} },
} as unknown as SitePageData;

const normalizeText = (value: string | null) => (value ?? "").replace(/\s+/g, " ").trim();

const copyFixture = (data: SitePageData): SitePageData =>
  JSON.parse(JSON.stringify(data)) as SitePageData;

const linkSummary = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("a")).map((link) => ({
    href: link.getAttribute("href"),
    text: normalizeText(link.textContent),
  }));

const headingSummary = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("h1, h2, h3")).map((heading) =>
    normalizeText(heading.textContent),
  );

function renderEditorPreview(data: SitePageData) {
  const root = data.root as unknown as { props?: { theme?: unknown } };
  const theme = parseStorefrontTheme(root?.props?.theme);

  return render(
    <div
      className="storefront-layout app-light min-h-full"
      style={getStorefrontThemeStyle(theme)}
    >
      <Render config={puckConfig as unknown as Config} data={data as unknown as Data} />
    </div>,
  );
}

describe("SitePageRenderer", () => {
  afterEach(() => cleanup());

  it("renders the same shop fixture in editor preview and public renderer", () => {
    expect(validateSitePageDraftData(shopFixture).valid).toBe(true);

    const editorView = renderEditorPreview(copyFixture(shopFixture));
    const publicView = render(<SitePageRenderer data={shopFixture} />);

    expect(normalizeText(publicView.container.textContent)).toBe(
      normalizeText(editorView.container.textContent),
    );
    expect(linkSummary(publicView.container)).toEqual(linkSummary(editorView.container));
    expect(headingSummary(publicView.container)).toEqual(headingSummary(editorView.container));

    const publicWrapper = publicView.container.firstElementChild as HTMLElement | null;
    const editorWrapper = editorView.container.firstElementChild as HTMLElement | null;
    expect(publicWrapper?.style.getPropertyValue("--tenant-primary")).toBe(shopTheme.primary);
    expect(editorWrapper?.style.getPropertyValue("--tenant-primary")).toBe(shopTheme.primary);
    expect(publicWrapper?.style.getPropertyValue("--tenant-accent-foreground")).toBe(
      editorWrapper?.style.getPropertyValue("--tenant-accent-foreground"),
    );

    for (const view of [publicView, editorView]) {
      const next = view.container.querySelector<HTMLButtonElement>(
        'button[aria-label="Slide tiếp theo"]',
      );
      expect(next).toBeTruthy();
      fireEvent.click(next as HTMLButtonElement);
      expect(view.container.querySelector('[style*="translateX(-100%)"]')).toBeTruthy();
    }
  });

  it("renders older fixture pages with omitted collections and grid columns identically", () => {
    expect(validateSitePageDraftData(legacyFixture).valid).toBe(true);

    const editorView = renderEditorPreview(copyFixture(legacyFixture));
    const publicView = render(<SitePageRenderer data={legacyFixture} />);

    for (const view of [editorView, publicView]) {
      expect(view.container.textContent).toContain("FAQ cũ");
      expect(view.container.textContent).toContain("Chưa có câu hỏi nào.");
      expect(view.container.textContent).toContain("Cột cũ");
      expect(view.container.textContent).toContain("Nội dung cột");
      expect(view.container.textContent).toContain("Banner chiến dịch chưa có slide nào.");
    }

    expect(normalizeText(publicView.container.textContent)).toBe(
      normalizeText(editorView.container.textContent),
    );
  });

  it("renders nothing when the published layout is invalid", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const invalid = {
        content: [{ type: "ScriptBlock", props: {} }],
        root: { props: {} },
      } as unknown as SitePageData;
      const { container } = render(<SitePageRenderer data={invalid} />);

      expect(container.firstChild).toBeNull();
      expect(errorSpy).toHaveBeenCalledWith(
        "[site-page-renderer] invalid published layout",
        expect.any(Array),
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});
