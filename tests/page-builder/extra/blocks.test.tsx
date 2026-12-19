import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StorySection from "@/page-builder/extra/blocks/StorySection";
import TeamSection from "@/page-builder/extra/blocks/TeamSection";
import ContactSection from "@/page-builder/extra/blocks/ContactSection";
import PolicySection from "@/page-builder/extra/blocks/PolicySection";
import TimelineSection from "@/page-builder/extra/blocks/TimelineSection";
import StatsSection from "@/page-builder/extra/blocks/StatsSection";
import TestimonialsSection from "@/page-builder/extra/blocks/TestimonialsSection";
import FaqCategories from "@/page-builder/extra/blocks/FaqCategories";
import {
  extraBlockNames,
  extraEditorComponents,
  extraRenderComponents,
} from "@/page-builder/extra/index";

vi.mock("next/link", () => ({
  default: (props: { children?: ReactNode; href: string } & Record<string, unknown>) => {
    const { children, ...rest } = props;
    return <a {...rest}>{children}</a>;
  },
}));

describe("extra content blocks", () => {
  afterEach(() => cleanup());

  it("renders every block from its exported render component and defaults", () => {
    for (const name of extraBlockNames) {
      const renderComponent = extraRenderComponents[name].render;
      const defaultProps = extraEditorComponents[name].defaultProps ?? {};
      const element = renderComponent({
        ...(defaultProps as Record<string, unknown>),
        id: `smoke-${name}`,
      } as never);
      const { container } = render(element);

      expect(container.textContent?.trim().length).toBeGreaterThan(0);
      cleanup();
    }
  });

  it("renders StorySection content, artwork and safe links only", () => {
    const { container, rerender } = render(
      <StorySection
        id="story-1"
        eyebrow="Câu chuyện"
        title="Hành trình thương hiệu"
        description="Mô tả câu chuyện"
        quote="Trích dẫn truyền cảm hứng"
        signature="Đội ngũ"
        buttonLabel="Tìm hiểu"
        buttonHref="https://example.vn/about"
        headingStyle="serif"
      />,
    );

    expect(screen.getByRole("heading", { name: "Hành trình thương hiệu" })).toBeTruthy();
    expect(screen.getByText("Trích dẫn truyền cảm hứng")).toBeTruthy();
    const external = screen.getByRole("link", { name: "Tìm hiểu" });
    expect(external.getAttribute("href")).toBe("https://example.vn/about");
    expect(external.getAttribute("target")).toBe("_blank");
    expect(external.getAttribute("rel")).toBe("noopener noreferrer");
    expect(container.querySelector("svg")).toBeTruthy();
    expect(screen.getByRole("heading").className).toContain("font-serif");

    rerender(
      <StorySection
        title="Có ảnh"
        image={{
          mediaId: 3,
          alt: "Không gian cửa hàng",
          media: { url: "http://cdn.test/store.jpg", alt_text: "Ảnh cửa hàng" },
        }}
        buttonLabel="Không an toàn"
        buttonHref="javascript:alert(1)"
      />,
    );

    expect(screen.getByAltText("Không gian cửa hàng")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("renders TeamSection members with fallback initials and skips unsafe links", () => {
    render(
      <TeamSection
        title="Đội ngũ"
        columns="2"
        members={[
          {
            name: "Nguyễn Minh Anh",
            role: "Sáng lập",
            bio: "Giới thiệu",
            photo: null,
            href: "javascript:alert(1)",
          },
          {
            name: "Trần Thu Hà",
            role: "Thiết kế",
            bio: "Nội dung",
            photo: {
              mediaId: 5,
              alt: "Chân dung Hà",
              media: { url: "http://cdn.test/ha.jpg", alt_text: "Hà" },
            },
            href: "/about",
          },
        ]}
      />,
    );

    expect(screen.getByText("Nguyễn Minh Anh")).toBeTruthy();
    expect(screen.getByText("NM")).toBeTruthy();
    expect(screen.getByAltText("Chân dung Hà")).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("/about");
  });

  it("renders ContactSection channels in an address and validates link protocol", () => {
    const { container } = render(
      <ContactSection
        title="Liên hệ"
        hours="Thứ 2 - Chủ nhật"
        buttonLabel="Trang liên hệ"
        buttonHref="/contact"
        channels={[
          {
            icon: "phone",
            label: "Điện thoại",
            value: "Số liên hệ",
            href: "tel:0123",
            note: "Trong giờ làm việc",
          },
          {
            icon: "globe",
            label: "Website",
            value: "example.vn",
            href: "https://example.vn",
            note: "",
          },
        ]}
      />,
    );

    expect(container.querySelector("address")).toBeTruthy();
    expect(screen.getByText("Thứ 2 - Chủ nhật")).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/contact",
      "https://example.vn",
    ]);
    expect(links[1].getAttribute("target")).toBe("_blank");
  });

  it("renders PolicySection table of contents and section anchors", () => {
    const { rerender, container } = render(
      <PolicySection
        id="return-policy"
        title="Chính sách đổi trả"
        intro="Giới thiệu"
        showToc
        sections={[
          { heading: "Điều kiện", body: "Nội dung điều kiện" },
          { heading: "Quy trình", body: "Nội dung quy trình" },
        ]}
        contactLabel="Liên hệ"
        contactHref="/contact"
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Mục lục nội dung" });
    expect(nav).toBeTruthy();
    expect(nav.querySelectorAll("a")).toHaveLength(2);
    expect(container.querySelector("#return-policy-muc-1")).toBeTruthy();
    expect(container.querySelector("#return-policy-muc-2")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Liên hệ" }).getAttribute("href")).toBe("/contact");

    rerender(
      <PolicySection
        id="return-policy"
        title="Chính sách"
        showToc={false}
        sections={[{ heading: "Điều kiện", body: "Nội dung" }]}
      />,
    );
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("renders TimelineSection as an ordered timeline with both layouts", () => {
    const items = [
      { period: "Khởi đầu", title: "Mốc một", description: "Mô tả", image: null },
      { period: "Hiện tại", title: "Mốc hai", description: "Mô tả hai", image: null },
    ];
    const { container, rerender } = render(
      <TimelineSection title="Hành trình" layout="vertical" items={items} />,
    );

    const list = container.querySelector("ol");
    expect(list).toBeTruthy();
    expect(list?.querySelectorAll(":scope > li")).toHaveLength(2);
    expect(screen.getByText("Mốc một")).toBeTruthy();

    rerender(<TimelineSection title="Hành trình" layout="alternating" items={items} />);
    expect(container.querySelector("ol")?.className).toContain("max-w-5xl");
    expect(container.querySelector("ol > li")?.className).toContain("lg:grid-cols-2");
  });

  it("renders StatsSection values with definition-list semantics and empty state", () => {
    const { container, rerender } = render(
      <StatsSection
        title="Cam kết"
        variant="tinted"
        columns="2"
        items={[
          { icon: "truck", value: "Toàn quốc", label: "Giao hàng", note: "Ghi chú" },
          { icon: "heart", value: "Tận tâm", label: "Hỗ trợ", note: "" },
        ]}
      />,
    );

    expect(container.querySelectorAll("dt")).toHaveLength(2);
    expect(container.querySelectorAll("dd")).toHaveLength(2);
    expect(screen.getByText("Toàn quốc")).toBeTruthy();

    rerender(<StatsSection title="Cam kết" items={[]} />);
    expect(screen.getByText("Chưa có số liệu nào.")).toBeTruthy();
  });

  it("renders TestimonialsSection with featured layout and safe content", () => {
    const { container } = render(
      <TestimonialsSection
        title="Chia sẻ"
        layout="featured"
        columns="3"
        items={[
          { quote: "Trích dẫn một", author: "Khách A", role: "Khách hàng", avatar: null },
          {
            quote: "Trích dẫn hai",
            author: "Khách B",
            role: "Khách hàng",
            avatar: {
              mediaId: 7,
              alt: "Ảnh Khách B",
              media: { url: "http://cdn.test/b.jpg", alt_text: "B" },
            },
          },
        ]}
      />,
    );

    expect(container.querySelectorAll("blockquote")).toHaveLength(2);
    expect(container.querySelectorAll("figure")).toHaveLength(2);
    expect(screen.getByAltText("Ảnh Khách B")).toBeTruthy();
    expect(container.querySelector("li")?.className).toContain("md:col-span-2");
  });

  it("renders FaqCategories with accessible tabs, keyboard navigation and details", () => {
    const { container } = render(
      <FaqCategories
        title="Câu hỏi"
        openFirst
        categories={[
          {
            name: "Giao hàng",
            items: [{ question: "Thời gian giao?", answer: "Theo khu vực" }],
          },
          {
            name: "Đổi trả",
            items: [
              { question: "Điều kiện đổi trả?", answer: "Theo chính sách" },
              { question: "Cần hóa đơn?", answer: "Không bắt buộc" },
            ],
          },
        ]}
      />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(2);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Thời gian giao?")).toBeTruthy();
    expect(container.querySelector("details")?.open).toBe(true);

    fireEvent.click(tabs[1]);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Điều kiện đổi trả?")).toBeTruthy();
    expect(screen.queryByText("Thời gian giao?")).toBeNull();

    fireEvent.keyDown(tabs[1], { key: "ArrowRight" });
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[0]);

    fireEvent.keyDown(tabs[0], { key: "End" });
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
  });

  it("renders FaqCategories single category without a tablist and empty state", () => {
    const { rerender } = render(
      <FaqCategories
        title="Câu hỏi"
        categories={[
          { name: "Chung", items: [{ question: "Hỏi?", answer: "Đáp" }] },
        ]}
      />,
    );

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("heading", { name: "Chung" })).toBeTruthy();

    rerender(<FaqCategories title="Câu hỏi" categories={[]} />);
    expect(screen.getByText("Chưa có danh mục câu hỏi nào.")).toBeTruthy();
  });
});
