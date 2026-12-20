import { describe, expect, it } from "vitest";
import { buildProductFormValues } from "@/features/admin/products/types";

const product = (
  variants: Array<{
    id: number;
    sku: string;
    price: number;
    stock_quantity: number;
    attribute_values?: Array<{ id: number }>;
  }>,
) => ({
  id: 7,
  name: "Sản phẩm A",
  slug: "san-pham-a",
  base_price: "100000",
  variants,
});

describe("buildProductFormValues variant attribute metadata", () => {
  it("snapshots loaded linked attribute values and marks them as loaded", () => {
    const values = buildProductFormValues(
      product([
        {
          id: 11,
          sku: "SKU-1",
          price: 100000,
          stock_quantity: 2,
          attribute_values: [{ id: 3 }, { id: 4 }],
        },
      ]),
    );

    expect(values.variants[0]).toMatchObject({
      attribute_value_ids: [3, 4],
      attributeValuesLoaded: true,
      originalAttributeValueIds: [3, 4],
    });
  });

  it("marks an explicitly empty attribute_values array as loaded with no linked ids", () => {
    const values = buildProductFormValues(
      product([
        {
          id: 12,
          sku: "SKU-2",
          price: 100000,
          stock_quantity: 2,
          attribute_values: [],
        },
      ]),
    );

    expect(values.variants[0]).toMatchObject({
      attribute_value_ids: [],
      attributeValuesLoaded: true,
      originalAttributeValueIds: [],
    });
  });

  it("marks a variant without attribute_values (legacy summary only) as not loaded", () => {
    const values = buildProductFormValues(
      product([
        {
          id: 13,
          sku: "SKU-3",
          price: 100000,
          stock_quantity: 2,
          options_summary: { color: "Đỏ", size: "M" },
        } as never,
      ]),
    );

    expect(values.variants[0]).toMatchObject({
      attribute_value_ids: [],
      attributeValuesLoaded: false,
      originalAttributeValueIds: [],
    });
  });
});
