import { renderToStaticMarkup } from "react-dom/server";
import type { Config, Data } from "@puckeditor/core";
import { Render } from "@puckeditor/core/rsc";
import { describe, expect, it } from "vitest";
import { getPuckConfigForPage } from "@/page-builder/config/puck.config";
import { sitePageRenderConfig } from "@/page-builder/config/render.config";
import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import RichTextSection from "@/page-builder/components/RichTextSection";
import type { RichTextProps } from "@/page-builder/types";

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

describe("text typography in editor and public renderer", () => {
  it("uses identical persisted typography in editor and storefront renders", () => {
    const data = {
      root: { props: { title: "Typography" } },
      content: [
        {
          type: "RichTextSection",
          props: { id: "rich-text", title: "Tiêu đề thử", content: "Dòng 1\nDòng 2", headingLevel: "h3", headingSize: "xl", headingWeight: "semibold", bodySize: "lg", bodyWeight: "medium", textAlignment: "center" },
        },
        {
          type: "HeroSection",
          props: { id: "hero", title: "Hero", description: "Mô tả", headingLevel: "h2", headingSize: "sm", headingWeight: "normal" },
        },
        {
          type: "SplitHeroSection",
          props: { id: "split", title: "Ảnh lớn", headingLevel: "h3", headingSize: "lg" },
        },
        {
          type: "PromoBanner",
          props: { id: "promo", title: "Ưu đãi", headingLevel: "h4", headingSize: "md", align: "right" },
        },
      ],
    };
    expect(validateSitePageDraftData(data).valid).toBe(true);
    for (const config of [getPuckConfigForPage("home"), sitePageRenderConfig]) {
      const document = parse(renderToStaticMarkup(<Render config={config as unknown as Config} data={data as unknown as Data} />));
      const textHeading = Array.from(document.querySelectorAll("h3")).find((node) => node.textContent === "Tiêu đề thử");
      expect(textHeading).toBeTruthy();
      expect(textHeading?.classList.contains("text-3xl")).toBe(true);
      expect(textHeading?.classList.contains("lg:text-5xl")).toBe(true);
      expect(textHeading?.classList.contains("font-semibold")).toBe(true);
      expect(textHeading?.closest("section")?.classList.contains("text-center")).toBe(true);
      const body = textHeading?.closest("section")?.querySelector("p");
      expect(body?.textContent).toBe("Dòng 1\nDòng 2");
      expect(body?.classList.contains("sm:text-lg")).toBe(true);
      expect(body?.classList.contains("font-medium")).toBe(true);
      expect(body?.classList.contains("[overflow-wrap:anywhere]")).toBe(true);
      expect(document.querySelector("h2")?.textContent).toBe("Hero");
      expect(document.querySelector("h2")?.classList.contains("font-normal")).toBe(true);
      expect(document.querySelector("h4")?.textContent).toBe("Ưu đãi");
    }
  });

  it("preserves styling on legacy texts and never interprets arbitrary CSS, markup or inherited keys", () => {
    const malicious = {
      title: "<script>alert(1)</script>",
      content: "<img src=x onerror=alert(1)>",
      headingLevel: "script",
      headingSize: "fixed inset-0",
      headingWeight: "constructor",
      bodySize: "__proto__",
      textAlignment: "right evil",
    } as unknown as RichTextProps;
    const document = parse(renderToStaticMarkup(<RichTextSection {...malicious} />));
    const heading = document.querySelector("h2");
    expect(heading?.textContent).toBe(malicious.title);
    expect(heading?.classList.contains("text-xl")).toBe(true);
    expect(heading?.classList.contains("font-bold")).toBe(true);
    expect(document.querySelector("p")?.textContent).toBe(malicious.content);
    expect(document.querySelector("script,img")).toBeNull();
    expect(document.querySelector(".fixed,.evil,.constructor")).toBeNull();
  });
});
