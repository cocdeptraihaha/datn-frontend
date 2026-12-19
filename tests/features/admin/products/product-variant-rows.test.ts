import { describe, expect, it } from "vitest";
import type { ProductVariantFormValue } from "@/lib/product-form-schema";
import { buildProductVariantRows } from "@/features/admin/products/product-variant-rows";

const variant = (
  overrides: Partial<ProductVariantFormValue> = {},
): ProductVariantFormValue => ({
  sku: "SKU-1",
  price: 1000,
  compare_at_price: null,
  stock_quantity: 10,
  attribute_value_ids: [],
  ...overrides,
});

describe("buildProductVariantRows", () => {
  it("keeps form indexes while assigning display indexes after deleted variants", () => {
    const rows = buildProductVariantRows(
      [
        variant({ id: 11, sku: "A" }),
        variant({ id: 12, sku: "B", isDeleted: true }),
        variant({ id: 13, sku: "C" }),
      ],
      [{ id: "field-0" }, { id: "field-1" }, { id: "field-2" }],
    );

    expect(
      rows.map((row) => ({
        key: row.key,
        index: row.index,
        displayIndex: row.displayIndex,
        sku: row.variant.sku,
      })),
    ).toEqual([
      { key: 11, index: 0, displayIndex: 0, sku: "A" },
      { key: 13, index: 2, displayIndex: 1, sku: "C" },
    ]);
  });

  it("falls back from persisted id to field id to a temporary key", () => {
    const rows = buildProductVariantRows(
      [variant({ sku: "A" }), variant({ sku: "B" })],
      [{ id: "field-0" }],
    );

    expect(rows.map((row) => row.key)).toEqual(["field-0", "temp-1"]);
  });
});
