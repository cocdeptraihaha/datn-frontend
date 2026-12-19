import { describe, expect, it } from "vitest";
import {
  SLUG_PATTERN,
  summarizeCreated,
  typeLabels,
} from "@/app/(app)/admin/online-store/pages/online-store-pages-model";

describe("online store pages model", () => {
  it("accepts lowercase kebab-case slugs only", () => {
    expect(SLUG_PATTERN.test("gioi-thieu")).toBe(true);
    expect(SLUG_PATTERN.test("product-layout-category-4")).toBe(true);
    expect(SLUG_PATTERN.test("Gioi-Thieu")).toBe(false);
    expect(SLUG_PATTERN.test("gioi--thieu")).toBe(false);
    expect(SLUG_PATTERN.test("-gioi-thieu")).toBe(false);
  });

  it("falls back to submitted fields when creation response is partial", () => {
    expect(
      summarizeCreated(
        { slug: "bao-hanh", title: "Bảo hành", page_type: "policy" },
        { draft_version: 3, published_version: 2 },
      ),
    ).toMatchObject({
      slug: "bao-hanh",
      title: "Bảo hành",
      page_type: "policy",
      draft_version: 3,
      published_version: 2,
      has_unpublished_changes: true,
    });
  });

  it("keeps Vietnamese labels for page types and unknown types verbatim", () => {
    expect(typeLabels.home).toBe("Trang chủ");
    expect(typeLabels.product).toBe("Bố cục sản phẩm");
    expect(typeLabels.unknown ?? "unknown").toBe("unknown");
  });
});
