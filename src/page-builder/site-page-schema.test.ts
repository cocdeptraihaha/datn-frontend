import { describe, expect, it } from "vitest";
import {
  SITE_PAGE_MAX_BLOCKS,
  collectSitePageIssues,
  formatSitePageIssueLocation,
  hexColorSchema,
  isHexColorValue,
  isSitePageDraftDataValid,
  validateSitePageDraftData,
} from "./site-page-schema";

const issueKeys = (data: unknown): string[] =>
  collectSitePageIssues(data).map((issue) => `${issue.path.join(".")}:${issue.message}`);

const block = (type: string, props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  type,
  props,
  ...extra,
});

describe("sitePageDraftDataSchema — valid shapes", () => {
  it("accepts an empty draft page", () => {
    expect(isSitePageDraftDataValid({ content: [], root: { props: {} } })).toBe(true);
  });

  it("accepts legacy data without zones and with hydrated media", () => {
    const data = {
      content: [
        block("HeroSection", {
          id: "hero-1",
          title: "Tiêu đề",
          buttonHref: "/collections/all",
          image: {
            mediaId: 4,
            alt: "Ảnh",
            media: { url: "http://cdn.test/a.jpg", alt_text: "Ảnh", mime_type: "image/jpeg" },
          },
        }),
      ],
      root: { props: { title: "Trang chủ", theme: { primary: "#2563EB" } } },
    };

    expect(issueKeys(data)).toEqual([]);
  });

  it("accepts the full Puck 0.24 shape: readOnly maps, zones and nested grid slots", () => {
    const data = {
      content: [
        block(
          "GridSection",
          {
            preset: "halves",
            spans: { column1: { mobile: 12, tablet: 6, desktop: 6 } },
            column1: [
              block("IconCard", { id: "card-1", title: "Thẻ", href: "https://example.com" }),
            ],
            column2: [
              block("RichTextSection", { id: "rich-1", content: "Nội dung" }),
            ],
          },
          { id: "grid-1", readOnly: { preset: true } },
        ),
      ],
      root: { props: { title: "Trang" }, readOnly: true },
      zones: {
        "hero-slot": [block("RichTextSection", { content: "Trong zone" }, { readOnly: false })],
      },
    };

    expect(issueKeys(data)).toEqual([]);
    expect(validateSitePageDraftData(data)).toEqual({ valid: true, issues: [] });
  });
});

describe("sitePageDraftDataSchema — structural rejections", () => {
  it("rejects a missing or non-array content", () => {
    expect(issueKeys({ root: { props: {} } })).toContain(
      "content:Nội dung trang phải có mảng content.",
    );
    expect(issueKeys({ content: {}, root: { props: {} } })).toContain(
      "content:Nội dung trang phải có mảng content.",
    );
    expect(issueKeys(null)).toContain(":Nội dung trang phải có mảng content.");
  });

  it("rejects a missing root", () => {
    expect(issueKeys({ content: [] })).toContain("root:Nội dung trang phải có root.");
    expect(issueKeys({ content: [], root: [] })).toContain("root:Nội dung trang phải có root.");
  });

  it("rejects unknown keys at the data and root level", () => {
    const paths = issueKeys({
      content: [],
      root: { props: {}, extra: true },
      pages: [],
    });

    expect(paths).toContain(":Dữ liệu trang chỉ được chứa content, root hoặc zones.");
    expect(paths).toContain("root:Root chỉ được chứa props và readOnly.");
  });

  it("rejects an unknown block type and extra block keys", () => {
    const paths = issueKeys({
      content: [block("ScriptBlock", {}, { script: "<xss>" })],
      root: { props: {} },
    });

    expect(paths).toContain("content.0.type:Block không được phép: ScriptBlock");
    expect(paths).toContain("content.0:Block không hợp lệ.");
  });

  it("rejects a block without props and a non-string id", () => {
    const paths = issueKeys({
      content: [
        { type: "RichTextSection" },
        { type: "RichTextSection", props: {}, id: 42 },
      ],
      root: { props: {} },
    });

    expect(paths).toContain("content.0.props:Block thiếu props hợp lệ.");
    expect(paths).toContain("content.1.id:Mã block phải là chuỗi.");
  });

  it("rejects an invalid readOnly value but accepts maps and booleans", () => {
    expect(
      issueKeys({ content: [block("RichTextSection", {}, { readOnly: "yes" })], root: { props: {} } }),
    ).toContain("content.0.readOnly:Trường readOnly phải là object hoặc boolean.");

    expect(
      issueKeys({ content: [], root: { props: {}, readOnly: 42 } }),
    ).toContain("root.readOnly:Trường readOnly phải là object hoặc boolean.");

    // Laravel's `is_array` accepts arrays, matching `readOnly: { ... }` maps.
    expect(issueKeys({ content: [], root: { props: {}, readOnly: [] } })).toEqual([]);
  });

  it("rejects a malformed zones map", () => {
    expect(issueKeys({ content: [], root: { props: {} }, zones: [] })).toContain(
      "zones:Zones phải là một object.",
    );
    expect(
      issueKeys({ content: [], root: { props: {} }, zones: { "hero-slot": "nope" } }),
    ).toContain("zones.hero-slot:Zone không hợp lệ.");
  });

  it("rejects a block nested inside a grid column with a bad type", () => {
    const paths = issueKeys({
      content: [
        block("GridSection", { column1: [block("ScriptBlock", {})] }),
      ],
      root: { props: {} },
    });

    expect(paths).toContain("content.0.props.column1.0.type:Block không được phép: ScriptBlock");
  });

  it("rejects an invalid grid preset and malformed spans", () => {
    const paths = issueKeys({
      content: [
        block("GridSection", { preset: "invalid" }),
        block("GridSection", {
          spans: { column5: { desktop: 4 }, column1: { wide: 4 }, column2: { desktop: 30 } },
        }),
      ],
      root: { props: {} },
    });

    expect(paths).toContain("content.0.props.preset:GridSection có preset không hợp lệ.");
    // An unknown slot key or breakpoint is rejected at the spans/column level.
    expect(paths).toContain("content.1.props.spans:GridSection spans không hợp lệ.");
    expect(paths).toContain("content.1.props.spans.column1:GridSection spans không hợp lệ.");
    expect(paths).toContain(
      "content.1.props.spans.column2.desktop:Độ rộng cột phải là số nguyên từ 1 đến 12.",
    );
  });

  it("rejects nesting a grid inside a grid column", () => {
    expect(
      issueKeys({
        content: [
          block("GridSection", { preset: "halves", column1: [block("GridSection", { column1: [] })] }),
        ],
        root: { props: {} },
      }),
    ).toContain("content.0.props.column1.0.type:GridSection không được lồng trong GridSection.");
  });

  it("rejects a grid column that is not a block array", () => {
    expect(issueKeys({ content: [block("GridSection", { column1: {} })], root: { props: {} } })).toContain(
      "content.0.props.column1:Cột của GridSection phải là mảng block.",
    );
  });

  it("enforces the shared block limit across content, zones and grid slots", () => {
    const many = Array.from({ length: SITE_PAGE_MAX_BLOCKS }, (_, index) =>
      block("RichTextSection", { id: `b-${index}` }),
    );
    const paths = issueKeys({
      content: many,
      root: { props: {} },
      zones: { "extra-slot": [block("RichTextSection", { id: "over" })] },
    });

    expect(paths).toContain("zones.extra-slot.0:Trang có quá nhiều block.");
  });

  it("rejects a link that is neither an internal path nor http(s)", () => {
    expect(
      issueKeys({
        content: [block("PromoBanner", { buttonHref: "javascript:alert(1)" })],
        root: { props: {} },
      }),
    ).toContain("content.0.props.buttonHref:Liên kết chỉ được là đường dẫn nội bộ hoặc http/https.");

    expect(
      issueKeys({
        content: [block("IconCard", { href: "example.com" })],
        root: { props: {} },
      }),
    ).toContain("content.0.props.href:Liên kết chỉ được là đường dẫn nội bộ hoặc http/https.");
  });

  it("rejects data nested deeper than the server limit", () => {
    // The block itself is valid; only the root props are nested too deeply.
    let nested: unknown = { leaf: true };
    for (let index = 0; index < 14; index += 1) {
      nested = { nested };
    }

    expect(
      issueKeys({ content: [block("RichTextSection", { data: nested })], root: { props: {} } }),
    ).toContain(":Nội dung trang lồng quá sâu.");
  });

  it("rejects a payload over the size limit", () => {
    const paths = issueKeys({
      content: [block("RichTextSection", { content: "x".repeat(1_100_000) })],
      root: { props: {} },
    });

    expect(paths).toContain(":Nội dung trang vượt quá giới hạn kích thước.");
  });

  it("never mutates the serialized draft", () => {
    const data = { content: [block("RichTextSection", { title: "A" })], root: { props: {} } };
    const snapshot = JSON.stringify(data);

    validateSitePageDraftData(data);

    expect(JSON.stringify(data)).toBe(snapshot);
  });
});

describe("hex color schema", () => {
  it("accepts #RRGGBB and rejects other formats", () => {
    expect(isHexColorValue("#2563EB")).toBe(true);
    expect(isHexColorValue("  #abcdef  ")).toBe(true);
    expect(isHexColorValue("#fff")).toBe(false);
    expect(isHexColorValue("2563eb")).toBe(false);
    expect(hexColorSchema.safeParse("#GGGGGG").success).toBe(false);
  });
});

describe("formatSitePageIssueLocation", () => {
  it("labels known segments and indexes", () => {
    expect(formatSitePageIssueLocation([])).toBe("Trang");
    expect(formatSitePageIssueLocation(["content", 2, "props", "column1", 0])).toBe(
      "Nội dung › #3 › Thuộc tính › Cột 1 › #1",
    );
  });
});
