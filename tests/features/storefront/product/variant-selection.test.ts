import { describe, expect, it } from "vitest";
import {
  buildVariantOptionModel,
  isVariantOptionAvailable,
  resolveVariantSelection,
  selectVariantOption,
  variantStockQuantity,
  variantOptionStockState,
} from "@/features/storefront/product/variant-selection";

const colorAttribute = { id: 1, name: "Màu sắc", code: "color" };
const sizeAttribute = { id: 2, name: "Kích cỡ", code: "size" };

describe("buildVariantOptionModel", () => {
  it("keeps configured color and size combinations with swatches only for valid color codes", () => {
    const variants = [
      {
        id: 1,
        sku: "AO-DO-M",
        stock_quantity: 4,
        options_summary: { "Màu sắc": "Đỏ", "Kích cỡ": "M" },
        attribute_values: [
          { id: 1, value: "do", label: "Đỏ", color_code: "#ff0000", attribute: colorAttribute },
          { id: 2, value: "m", label: "M", attribute: sizeAttribute },
        ],
      },
      {
        id: 2,
        sku: "AO-XANH-M",
        stock_quantity: 3,
        options_summary: { "Màu sắc": "Xanh", "Kích cỡ": "M" },
        attribute_values: [
          { id: 3, value: "xanh", label: "Xanh", color_code: "blue-ish", attribute: colorAttribute },
          { id: 4, value: "m", label: "M", attribute: sizeAttribute },
        ],
      },
      {
        id: 3,
        sku: "AO-XANH-L",
        stock_quantity: 6,
        options_summary: { "Màu sắc": "Xanh", "Kích cỡ": "L" },
        attribute_values: [
          { id: 5, value: "xanh", label: "Xanh", color_code: "#0000ff", attribute: colorAttribute },
          { id: 6, value: "l", label: "L", attribute: sizeAttribute },
        ],
      },
    ];

    const model = buildVariantOptionModel(variants);

    expect(model.standard).toBe(true);
    expect(model.fallbackGroup).toBeNull();
    expect(model.attributeGroups).toEqual({
      "Màu sắc": ["Đỏ", "Xanh"],
      "Kích cỡ": ["M", "L"],
    });
    expect(model.optionColors).toEqual({
      "Màu sắc": { Đỏ: "#ff0000", Xanh: "#0000ff" },
    });

    const initial = resolveVariantSelection(model, null);
    expect(initial.selectedVariant?.id).toBe(1);
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "Màu sắc", "Xanh")).toBe(true);
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "Kích cỡ", "L")).toBe(true);
    expect(variantOptionStockState(model, initial.selectedOptions, "Kích cỡ", "L")).toBe("alternate");
    expect(resolveVariantSelection(model, selectVariantOption(model, initial.selectedOptions, "Kích cỡ", "L")).selectedVariant?.id).toBe(3);

    const next = selectVariantOption(model, initial.selectedOptions, "Màu sắc", "Xanh");
    expect(next).toEqual({ "Màu sắc": "Xanh", "Kích cỡ": "M" });
    expect(resolveVariantSelection(model, next).selectedVariant?.id).toBe(2);
  });

  it("falls back to one SKU option when every variant has empty attribute data", () => {
    const variants = [
      { id: 31, sku: "SP-01", options_summary: null, attribute_values: [] },
      { id: 32, sku: "SP-02", options_summary: {}, attribute_values: [] },
      { id: 33, sku: "SP-03" },
    ];

    const model = buildVariantOptionModel(variants);

    expect(model.standard).toBe(false);
    expect(model.fallbackGroup).toBe("SKU");
    expect(model.attributeGroups).toEqual({ SKU: ["SP-01", "SP-02", "SP-03"] });
    expect(model.optionColors).toEqual({});

    const initial = resolveVariantSelection(model, null);
    expect(initial.selectedVariant?.id).toBe(31);
    expect(initial.selectedOptions).toEqual({ SKU: "SP-01" });
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "SKU", "SP-03")).toBe(true);

    const next = selectVariantOption(model, initial.selectedOptions, "SKU", "SP-02");
    expect(next).toEqual({ SKU: "SP-02" });
    expect(resolveVariantSelection(model, next).selectedVariant?.id).toBe(32);
  });

  it("keeps duplicate combinations individually reachable through the SKU fallback group", () => {
    const variants = [
      { id: 41, sku: "AO-DO-M-1", options_summary: { "Màu sắc": "Đỏ", "Kích cỡ": "M" } },
      { id: 42, sku: "AO-DO-M-2", options_summary: { "Màu sắc": "Đỏ", "Kích cỡ": "M" } },
      { id: 43, sku: "AO-XANH-M", options_summary: { "Màu sắc": "Xanh", "Kích cỡ": "M" } },
    ];

    const model = buildVariantOptionModel(variants);

    expect(model.standard).toBe(false);
    expect(model.attributeGroups).toEqual({
      "Màu sắc": ["Đỏ", "Xanh"],
      "Kích cỡ": ["M"],
      SKU: ["AO-DO-M-1", "AO-DO-M-2", "AO-XANH-M"],
    });

    const duplicateOptions = selectVariantOption(model, {}, "SKU", "AO-DO-M-2");
    expect(resolveVariantSelection(model, duplicateOptions).selectedVariant?.id).toBe(42);

    const otherColor = selectVariantOption(model, duplicateOptions ?? {}, "Màu sắc", "Xanh");
    expect(resolveVariantSelection(model, otherColor).selectedVariant?.id).toBe(43);
    const backToFirstDuplicate = selectVariantOption(model, otherColor ?? {}, "SKU", "AO-DO-M-1");
    expect(resolveVariantSelection(model, backToFirstDuplicate).selectedVariant?.id).toBe(41);
  });

  it("keeps partial and missing combinations individually reachable without inventing colors", () => {
    const partial = buildVariantOptionModel([
      { id: 51, sku: "AO-DO", options_summary: { "Màu sắc": "Đỏ" } },
      { id: 52, sku: "AO-XANH-L", options_summary: { "Màu sắc": "Xanh", "Kích cỡ": "L" } },
    ]);

    expect(partial.standard).toBe(false);
    expect(partial.attributeGroups).toEqual({
      "Màu sắc": ["Đỏ", "Xanh"],
      "Kích cỡ": ["L"],
      SKU: ["AO-DO", "AO-XANH-L"],
    });
    expect(partial.optionColors).toEqual({});

    const partialSelected = selectVariantOption(partial, {}, "SKU", "AO-XANH-L");
    expect(resolveVariantSelection(partial, partialSelected).selectedVariant?.id).toBe(52);
    const backToPartial = selectVariantOption(partial, partialSelected ?? {}, "Màu sắc", "Đỏ");
    expect(resolveVariantSelection(partial, backToPartial).selectedVariant?.id).toBe(51);
    const sizeChoice = selectVariantOption(partial, backToPartial ?? {}, "Kích cỡ", "L");
    expect(resolveVariantSelection(partial, sizeChoice).selectedVariant?.id).toBe(52);

    const missing = buildVariantOptionModel([
      { id: 61, sku: "AO-DO-M", options_summary: { "Màu sắc": "Đỏ", "Kích cỡ": "M" } },
      { id: 62, sku: "AO-KHONG-RO", options_summary: {}, attribute_values: [] },
    ]);

    expect(missing.attributeGroups.SKU).toEqual(["AO-DO-M", "AO-KHONG-RO"]);
    const missingSelected = selectVariantOption(missing, {}, "SKU", "AO-KHONG-RO");
    expect(resolveVariantSelection(missing, missingSelected).selectedVariant?.id).toBe(62);
  });

  it("disambiguates duplicate or missing SKU labels with the variant id", () => {
    const duplicateSkus = buildVariantOptionModel([
      { id: 71, sku: "DUP", options_summary: {} },
      { id: 72, sku: "DUP", options_summary: {} },
    ]);
    expect(duplicateSkus.attributeGroups.SKU).toEqual(["DUP (71)", "DUP (72)"]);

    const missingSkus = buildVariantOptionModel([
      { id: 81, sku: "", options_summary: {} },
      { id: 82, sku: "", options_summary: {} },
    ]);
    expect(missingSkus.attributeGroups.SKU).toEqual(["#81", "#82"]);
  });

  it("preserves single SKU, empty variants and reset behavior", () => {
    const single = buildVariantOptionModel([
      { id: 91, sku: "ONLY-ONE", options_summary: {}, attribute_values: [] },
    ]);
    expect(single.standard).toBe(true);
    expect(single.attributeGroups).toEqual({});
    expect(resolveVariantSelection(single, null).selectedVariant?.id).toBe(91);
    expect(resolveVariantSelection(single, {}).selectedVariant).toBeNull();

    const empty = buildVariantOptionModel([]);
    expect(empty.attributeGroups).toEqual({});
    expect(resolveVariantSelection(empty, null)).toEqual({
      selectedVariant: null,
      selectedOptions: {},
    });
  });

  it("normalizes stock from available override or stock quantity", () => {
    expect(variantStockQuantity({ stock_quantity: 5, available: 2 })).toBe(2);
    expect(variantStockQuantity({ stock_quantity: 5 })).toBe(5);
    expect(variantStockQuantity({ stock_quantity: 5, available: null })).toBe(5);
    expect(variantStockQuantity({ stock_quantity: -3 })).toBe(0);
  });

  it("uses linked display name and label, skips summary aliases by code or name, and keeps unrelated summary keys", () => {
    const model = buildVariantOptionModel([
      {
        id: 101,
        sku: "AO-DO-M",
        options_summary: {
          color: "do",
          "Màu sắc": "Đỏ",
          size: "m",
          "Chất liệu": "Cotton",
        },
        attribute_values: [
          { id: 1, value: "do", label: "Đỏ", color_code: "#ff0000", attribute: { id: 1, code: "color", name: "Màu sắc" } },
          { id: 2, value: "m", label: null, attribute: { id: 2, code: "size", name: "Kích thước" } },
        ],
      },
      {
        id: 102,
        sku: "AO-XANH-M",
        options_summary: { color: "xanh", size: "m", "Chất liệu": "Cotton" },
        attribute_values: [
          { id: 3, value: "xanh", label: "Xanh", color_code: "#0000ff", attribute: { id: 1, code: "color", name: "Màu sắc" } },
          { id: 4, value: "m", label: undefined, attribute: { id: 2, code: "size", name: "Kích thước" } },
        ],
      },
    ]);

    expect(model.standard).toBe(true);
    expect(model.fallbackGroup).toBeNull();
    expect(Object.keys(model.attributeGroups)).toEqual([
      "Chất liệu",
      "Màu sắc",
      "Kích thước",
    ]);
    expect(model.attributeGroups).toEqual({
      "Chất liệu": ["Cotton"],
      "Màu sắc": ["Đỏ", "Xanh"],
      "Kích thước": ["m"],
    });
    expect(model.attributeGroups.color).toBeUndefined();
    expect(model.attributeGroups.size).toBeUndefined();
    expect(model.optionColors).toEqual({
      "Màu sắc": { Đỏ: "#ff0000", Xanh: "#0000ff" },
    });

    const initial = resolveVariantSelection(model, null);
    expect(initial.selectedVariant?.id).toBe(101);
    expect(initial.selectedOptions).toEqual({
      "Chất liệu": "Cotton",
      "Màu sắc": "Đỏ",
      "Kích thước": "m",
    });
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "Màu sắc", "Xanh")).toBe(true);

    const next = selectVariantOption(model, initial.selectedOptions, "Màu sắc", "Xanh");
    expect(next).toEqual({
      "Chất liệu": "Cotton",
      "Màu sắc": "Xanh",
      "Kích thước": "m",
    });
    expect(resolveVariantSelection(model, next).selectedVariant?.id).toBe(102);
  });

  it("handles user-defined attribute names such as constructor and __proto__ without crashing", () => {
    const firstSummary = Object.fromEntries([
      ["constructor", "A"],
      ["__proto__", "X"],
      ["toString", "T"],
    ]) as Record<string, string>;
    const secondSummary = Object.fromEntries([
      ["constructor", "B"],
      ["__proto__", "X"],
      ["toString", "T"],
    ]) as Record<string, string>;

    const model = buildVariantOptionModel([
      { id: 121, sku: "U1", options_summary: firstSummary },
      { id: 122, sku: "U2", options_summary: secondSummary },
    ]);

    expect(model.standard).toBe(true);
    expect(Object.keys(model.attributeGroups).sort()).toEqual(
      ["__proto__", "constructor", "toString"].sort(),
    );
    expect(model.attributeGroups["constructor"]).toEqual(["A", "B"]);
    expect(Object.prototype.hasOwnProperty.call(model.attributeGroups, "__proto__")).toBe(true);
    expect(model.attributeGroups["__proto__"]).toEqual(["X"]);
    expect(model.attributeGroups["toString"]).toEqual(["T"]);

    const initial = resolveVariantSelection(model, null);
    expect(initial.selectedVariant?.id).toBe(121);
    expect(initial.selectedOptions["constructor"]).toBe("A");

    const next = selectVariantOption(model, initial.selectedOptions, "constructor", "B");
    const resolved = resolveVariantSelection(model, next);
    expect(resolved.selectedVariant?.id).toBe(122);
    expect(resolved.selectedOptions["__proto__"]).toBe("X");

    const linked = buildVariantOptionModel([
      {
        id: 131,
        sku: "L1",
        options_summary: { ctor: "a" },
        attribute_values: [
          { id: 1, value: "a", label: null, attribute: { code: "ctor", name: "constructor" } },
        ],
      },
    ]);
    expect(linked.attributeGroups["constructor"]).toEqual(["a"]);
  });
});

describe("stock-aware variant selection", () => {
  it("starts with the first purchasable SKU, disables globally empty values and reaches stocked combinations", () => {
    const model = buildVariantOptionModel([
      { id: 1, sku: "RED-S", options_summary: { Color: "Red", Size: "S" }, available: 0, stock_quantity: 10 },
      { id: 2, sku: "RED-M", options_summary: { Color: "Red", Size: "M" }, available: 2 },
      { id: 3, sku: "BLUE-S", options_summary: { Color: "Blue", Size: "S" }, available: 3 },
      { id: 4, sku: "GREEN-S", options_summary: { Color: "Green", Size: "S" }, available: 0 },
      { id: 5, sku: "INACTIVE", options_summary: { Color: "White", Size: "L" }, available: 20, is_active: false },
    ]);
    const initial = resolveVariantSelection(model, null);
    expect(initial.selectedVariant?.id).toBe(2);
    expect(model.attributeGroups.Color).toEqual(["Red", "Blue", "Green"]);
    expect(variantOptionStockState(model, initial.selectedOptions, "Color", "Green")).toBe("sold_out");
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "Color", "Green")).toBe(false);
    expect(selectVariantOption(model, initial.selectedOptions, "Color", "Green")).toBeNull();
    expect(variantOptionStockState(model, initial.selectedOptions, "Size", "S")).toBe("sold_out_combination");
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "Size", "S")).toBe(true);
    const switched = selectVariantOption(model, initial.selectedOptions, "Size", "S");
    expect(switched).toEqual({ Color: "Blue", Size: "S" });
    expect(resolveVariantSelection(model, switched).selectedVariant?.id).toBe(3);
    expect(variantOptionStockState(model, switched ?? {}, "Size", "M")).toBe("alternate");
    expect(resolveVariantSelection(model, selectVariantOption(model, switched ?? {}, "Size", "M")).selectedVariant?.id).toBe(2);
  });

  it("keeps sold-out products viewable but never treats their stock as positive", () => {
    const model = buildVariantOptionModel([
      { id: 1, sku: "A", available: 0, stock_quantity: 99 },
      { id: 2, sku: "B", stock_quantity: 0 },
    ]);
    const initial = resolveVariantSelection(model, null);
    expect(initial.selectedVariant?.id).toBe(1);
    expect(variantStockQuantity(initial.selectedVariant!)).toBe(0);
    expect(isVariantOptionAvailable(model, initial.selectedOptions, "SKU", "B")).toBe(true);
    const other = resolveVariantSelection(model, selectVariantOption(model, initial.selectedOptions, "SKU", "B"));
    expect(other.selectedVariant?.id).toBe(2);
    expect(variantStockQuantity(other.selectedVariant!)).toBe(0);
  });

  it("does not replace a shopper's explicitly selected variant if a refresh reports it sold out", () => {
    const model = buildVariantOptionModel([
      { id: 1, sku: "A", available: 0 },
      { id: 2, sku: "B", available: 2 },
    ]);
    const exact = resolveVariantSelection(model, { SKU: "A" });
    expect(exact.selectedVariant?.id).toBe(1);
    expect(variantStockQuantity(exact.selectedVariant!)).toBe(0);
  });
});
