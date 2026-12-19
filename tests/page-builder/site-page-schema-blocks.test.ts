import { describe, expect, it } from "vitest";
import {
  EXTRA_CONTENT_BLOCK_TYPES,
  PRODUCT_BLOCK_TYPES,
  collectSitePageIssues,
  isSitePageDraftDataValid,
} from "@/page-builder/site-page-schema";

const block = (type: string, props: Record<string, unknown> = {}) => ({ type, props });

describe("site page schema — expanded block allowlist", () => {
  it("accepts every product and extra content block, including inside grid slots", () => {
    const data = {
      content: [
        ...PRODUCT_BLOCK_TYPES.map((type) => block(type, { id: `product-${type}` })),
        ...EXTRA_CONTENT_BLOCK_TYPES.map((type) => block(type, { id: `extra-${type}` })),
        block("GridSection", {
          preset: "halves",
          column1: [block("ProductHeading", { headingLevel: "h2" })],
          column2: [block("StorySection", { title: "Câu chuyện" })],
        }),
      ],
      root: { props: { title: "Bố cục sản phẩm" } },
    };

    expect(isSitePageDraftDataValid(data)).toBe(true);
  });

  it("accepts reorder/hide spec row settings and rejects invalid spec mode or rows", () => {
    const valid = {
      content: [
        block("ProductSpecs", {
          mode: "highlights",
          rows: [
            { key: "cpu", group: "Hiệu năng" },
            { key: "origin", hidden: true },
          ],
        }),
      ],
      root: { props: {} },
    };
    expect(isSitePageDraftDataValid(valid)).toBe(true);

    const issues = collectSitePageIssues({
      content: [
        block("ProductSpecs", { mode: "carousel" }),
        block("ProductSpecs", { mode: "tabs", rows: {} }),
      ],
      root: { props: {} },
    });
    expect(issues.map((issue) => `${issue.path.join(".")}:${issue.message}`)).toEqual(
      expect.arrayContaining([
        "content.0.props.mode:Chế độ thông số không hợp lệ.",
        "content.1.props.rows:Danh sách thông số phải là mảng.",
      ]),
    );
  });
});
