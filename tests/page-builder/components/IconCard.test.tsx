import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import IconCard from "@/page-builder/components/IconCard";

const image = {
  mediaId: 12,
  alt: "Áo linen",
  media: {
    url: "https://cdn.test/ao-linen.jpg",
    alt_text: "Áo linen",
    mime_type: "image/jpeg",
  },
};

describe("IconCard", () => {
  afterEach(() => cleanup());

  it("renders a local collection card with an image as a full-bleed photo tile", () => {
    const { container } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Áo thường ngày"
        description="Áo thun, polo và áo dài tay"
        href="/collections/ao-thuong-ngay"
      />,
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    const link = links[0];
    expect(link.getAttribute("href")).toBe("/collections/ao-thuong-ngay");
    expect(link.className).toContain("group");
    expect(link.className).toContain("relative");
    expect(link.className).toContain("overflow-hidden");
    expect(link.className).toContain("rounded-2xl");
    expect(link.className).toContain("min-h-64");
    expect(link.className).toContain("lg:min-h-72");
    expect(link.className).toContain("focus-visible:ring-2");
    expect(link.className).toContain("focus-visible:ring-tenant-primary");
    expect(link.className).toContain("focus-visible:ring-offset-tenant-surface");

    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    expect(img?.getAttribute("alt")).toBe("Áo linen");
    expect(img?.getAttribute("src")).toContain("ao-linen.jpg");
    expect(img?.className).toContain("object-cover");
    expect(img?.className).toContain("object-top");
    expect(img?.className).not.toContain("object-[50%_30%]");
    expect(img?.className).not.toContain("object-[50%_68%]");
    expect(img?.className).toContain("transition-transform");
    expect(img?.className).toContain("motion-safe:group-hover:scale-105");
    expect(img?.className).toContain("motion-reduce:transition-none");
    expect(img?.className).not.toContain("h-6");
    expect(img?.style.position).toBe("absolute");

    const title = screen.getByRole("heading", { level: 3 });
    expect(title.textContent).toBe("Áo thường ngày");
    expect(title.className).toContain("text-white");

    const description = screen.getByText("Áo thun, polo và áo dài tay");
    expect(description.className).toContain("text-white/90");
    expect(description.className).toContain("line-clamp-2");

    const cta = screen.getByText("Xem thêm");
    expect(cta.tagName).toBe("SPAN");
    expect(cta.className).toContain("text-white");
    expect(cta.querySelector("svg")).toBeTruthy();

    const gradient = container.querySelector(".bg-linear-to-t");
    expect(gradient).toBeTruthy();
    expect(gradient?.className).toContain("from-black/90");
    expect(gradient?.className).toContain("via-black/50");
    expect(gradient?.className).toContain("to-transparent");

    expect(container.querySelector(".bg-tenant-primary")).toBeNull();
    expect(container.querySelector("a a")).toBeNull();
  });

  it("uses a lower focal point for the trousers collection slug", () => {
    const { container } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Quần"
        description="Jeans, quần dài vải và shorts"
        href="/collections/quan"
      />,
    );

    const img = container.querySelector("img");
    expect(img?.className).toContain("object-[50%_68%]");
    expect(img?.className).not.toContain("object-top");
  });

  it("uses a lower focal point when the title is Quần without accent", () => {
    const { container } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Quần"
        description="Jeans, quần dài vải và shorts"
        href="/collections/bottoms"
      />,
    );

    const img = container.querySelector("img");
    expect(img?.className).toContain("object-[50%_68%]");
    expect(img?.className).not.toContain("object-top");
  });

  it("matches optional trailing slash, query and hash but not deeper paths", () => {
    const { container, unmount } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Áo thường ngày"
        description="Mô tả"
        href="/collections/ao-thuong-ngay/?utm_source=home#top"
      />,
    );
    expect(container.querySelector(".bg-linear-to-t")).toBeTruthy();
    expect(screen.getByRole("link").className).toContain("group");
    unmount();

    const nested = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Trang con"
        description="Mô tả"
        href="/collections/ao-thuong-ngay/sub"
      />,
    );
    expect(nested.container.querySelector(".bg-linear-to-t")).toBeNull();
    expect(screen.getByRole("link").className).not.toContain("group");
  });

  it("avoids repeating the title as the image alt", () => {
    const { container, unmount } = render(
      <IconCard
        icon="star"
        iconImage={{ ...image, alt: "Áo thường ngày" }}
        title="Áo thường ngày"
        description="Mô tả"
        href="/collections/ao-thuong-ngay"
      />,
    );
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("");
    unmount();

    const noAlt = render(
      <IconCard
        icon="star"
        iconImage={{ mediaId: 1, media: { url: "https://cdn.test/ao.jpg" } }}
        title="Áo thường ngày"
        description="Mô tả"
        href="/collections/ao-thuong-ngay"
      />,
    );
    expect(noAlt.container.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  it("keeps non-category links with images as the default icon card", () => {
    const { container } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Bảng giá"
        description="Xem các gói"
        href="/pricing"
      />,
    );

    const link = screen.getByRole("link", { name: /Xem thêm/ });
    expect(link.getAttribute("href")).toBe("/pricing");
    expect(link.closest(".group")).toBeNull();

    const card = container.firstElementChild;
    expect(card?.className).toContain("p-5");
    expect(card?.className).not.toContain("overflow-hidden");

    const title = screen.getByRole("heading", { level: 3 });
    expect(title.className).toContain("text-tenant-foreground");
    expect(title.className).not.toContain("text-white");

    const img = container.querySelector("img");
    expect(img?.className).toContain("h-6");
    expect(img?.className).not.toContain("object-cover");
    expect(container.querySelector(".bg-linear-to-t")).toBeNull();
    expect(container.querySelector(".bg-tenant-primary")).toBeTruthy();
  });

  it("keeps the no-image fallback for collection links", () => {
    const { container } = render(
      <IconCard
        icon="truck"
        iconImage={null}
        title="Vận chuyển"
        description="Miễn phí toàn quốc"
        href="/collections/ao-thuong-ngay"
      />,
    );

    const link = screen.getByRole("link", { name: /Xem thêm/ });
    expect(link.getAttribute("href")).toBe("/collections/ao-thuong-ngay");
    expect(link.closest(".group")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".bg-tenant-primary svg")).toBeTruthy();
    expect(container.querySelector(".bg-linear-to-t")).toBeNull();
    expect(screen.getByText("Vận chuyển").className).toContain("text-tenant-foreground");
  });

  it("keeps external image links as the default card", () => {
    const { container } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Trang ngoài"
        description="Liên kết ngoài"
        href="https://example.com/collections/ao"
      />,
    );

    const link = screen.getByRole("link", { name: /Xem thêm/ });
    expect(link.getAttribute("href")).toBe("https://example.com/collections/ao");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.closest(".group")).toBeNull();
    expect(container.querySelector(".bg-linear-to-t")).toBeNull();
  });

  it("keeps the /collections/all link as the default card", () => {
    const { container } = render(
      <IconCard
        icon="star"
        iconImage={image}
        title="Tất cả sản phẩm"
        description="Toàn bộ danh mục"
        href="/collections/all"
      />,
    );

    const link = screen.getByRole("link", { name: /Xem thêm/ });
    expect(link.getAttribute("href")).toBe("/collections/all");
    expect(link.closest(".group")).toBeNull();
    expect(container.querySelector(".bg-linear-to-t")).toBeNull();
  });

  it("renders no link when href is missing", () => {
    const { container } = render(
      <IconCard
        icon="heart"
        iconImage={null}
        title="Yêu thích"
        description="Sản phẩm đã lưu"
      />,
    );

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText("Xem thêm")).toBeNull();
    expect(container.querySelector(".bg-tenant-primary svg")).toBeTruthy();
  });
});
