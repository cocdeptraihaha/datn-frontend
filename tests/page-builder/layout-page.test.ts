import { describe, expect, it } from "vitest";
import { isUsableLayoutPage } from "@/page-builder/layout-page";
import type { PublicSitePage } from "@/page-builder/types";

const page = (published_data: unknown): PublicSitePage =>
  ({
    slug: "product-layout",
    title: "Bố cục",
    published_data,
  }) as PublicSitePage;

describe("isUsableLayoutPage fallback guard", () => {
  it("rejects missing, empty and malformed published layouts", () => {
    expect(isUsableLayoutPage(null)).toBe(false);
    expect(isUsableLayoutPage(page({ content: [], root: { props: {} } }))).toBe(false);
    expect(isUsableLayoutPage(page({ content: [], root: { props: {} }, zones: { slot: [] } }))).toBe(
      false,
    );
    expect(
      isUsableLayoutPage(
        page({
          content: [{ type: "ScriptBlock", props: {} }],
          root: { props: {} },
        }),
      ),
    ).toBe(false);
  });

  it("accepts valid product layout content and zone-only layouts", () => {
    expect(
      isUsableLayoutPage(
        page({
          content: [{ type: "ProductPurchase", props: { id: "buy" } }],
          root: { props: { title: "Bố cục" } },
        }),
      ),
    ).toBe(true);

    expect(
      isUsableLayoutPage(
        page({
          content: [],
          root: { props: {} },
          zones: { "product-slot": [{ type: "ProductHeading", props: {} }] },
        }),
      ),
    ).toBe(true);
  });
});
