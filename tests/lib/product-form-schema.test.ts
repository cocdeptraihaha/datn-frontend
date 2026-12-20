import { describe, expect, it } from "vitest";
import {
  MONEY_MAX,
  STOCK_MAX,
  buildVariantPayloads,
  createEmptyProductForm,
  mapProductApiErrors,
  mapSpecTemplateApiErrors,
  mapVariantPayloadIndexes,
  parseSpecTemplateLabels,
  productFormSchema,
  specTemplateSchema,
  specsToRecord,
  type ProductFormValues,
  type ProductVariantFormValue,
} from "@/lib/product-form-schema";

const validValues = (overrides: Partial<ProductFormValues> = {}): ProductFormValues => ({
  ...createEmptyProductForm(),
  name: "Áo thun",
  base_price: 100000,
  ...overrides,
});

const variant = (
  overrides: Partial<ProductVariantFormValue> = {},
): ProductVariantFormValue => ({
  sku: "SKU-1",
  price: 100,
  compare_at_price: null,
  stock_quantity: 1,
  attribute_value_ids: [],
  ...overrides,
});

const issuePaths = (values: ProductFormValues) => {
  const result = productFormSchema.safeParse(values);
  return result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
};

describe("productFormSchema", () => {
  it("accepts the minimal valid product", () => {
    expect(issuePaths(validValues())).toEqual([]);
  });

  it("requires a name and caps it at 255 characters", () => {
    expect(issuePaths(validValues({ name: "   " }))).toContain(
      "name:Vui lòng nhập tên sản phẩm.",
    );
    expect(issuePaths(validValues({ name: "a".repeat(255) }))).toEqual([]);
    expect(issuePaths(validValues({ name: "a".repeat(256) }))).toContain(
      "name:Tên sản phẩm tối đa 255 ký tự.",
    );
  });

  it("requires a base price inside the decimal(14,2) range", () => {
    expect(issuePaths(validValues({ base_price: null }))).toContain(
      "base_price:Vui lòng nhập giá cơ bản.",
    );
    expect(issuePaths(validValues({ base_price: -1 }))).toContain(
      "base_price:Giá cơ bản phải là số không âm.",
    );
    expect(issuePaths(validValues({ base_price: Number.NaN }))).toContain(
      "base_price:Vui lòng nhập giá cơ bản.",
    );
    expect(issuePaths(validValues({ base_price: 0 }))).toEqual([]);
    expect(issuePaths(validValues({ base_price: MONEY_MAX }))).toEqual([]);
    expect(issuePaths(validValues({ base_price: MONEY_MAX + 0.01 }))).toContain(
      "base_price:Giá cơ bản vượt quá giới hạn cho phép.",
    );
  });

  it("caps optional slug and brand at 255 characters", () => {
    const paths = issuePaths(
      validValues({ slug: "x".repeat(256), brand: "y".repeat(256) }),
    );
    expect(paths).toContain("slug:Đường dẫn tối đa 255 ký tự.");
    expect(paths).toContain("brand:Thương hiệu tối đa 255 ký tự.");
  });

  it("ignores hidden variant rows when the toggle is off", () => {
    expect(
      issuePaths(
        validValues({
          hasVariants: false,
          variants: [variant({ sku: "", price: -5, stock_quantity: 1.5 })],
        }),
      ),
    ).toEqual([]);
  });

  it("validates visible variant rows", () => {
    const paths = issuePaths(
      validValues({
        hasVariants: true,
        variants: [
          variant({
            sku: "",
            price: null,
            compare_at_price: -1,
            stock_quantity: 1.5,
          }),
        ],
      }),
    );
    expect(paths).toContain("variants.0.sku:Vui lòng nhập mã SKU.");
    expect(paths).toContain("variants.0.price:Vui lòng nhập giá bán.");
    expect(paths).toContain("variants.0.compare_at_price:Giá so sánh phải là số không âm.");
    expect(paths).toContain("variants.0.stock_quantity:Tồn kho phải là số nguyên không âm.");
  });

  it("bounds stock by the signed 32-bit column", () => {
    expect(
      issuePaths(
        validValues({
          hasVariants: true,
          variants: [variant({ stock_quantity: STOCK_MAX })],
        }),
      ),
    ).toEqual([]);
    expect(
      issuePaths(
        validValues({
          hasVariants: true,
          variants: [variant({ stock_quantity: STOCK_MAX + 1 })],
        }),
      ),
    ).toContain("variants.0.stock_quantity:Tồn kho vượt quá giới hạn cho phép.");
  });

  it("allows an empty stock and empty compare-at price", () => {
    expect(
      issuePaths(
        validValues({
          hasVariants: true,
          variants: [variant({ price: 0, stock_quantity: null })],
        }),
      ),
    ).toEqual([]);
  });

  it("flags duplicate SKUs after trimming and ignores logically deleted rows", () => {
    const base = variant();
    const duplicates = issuePaths(
      validValues({
        hasVariants: true,
        variants: [base, variant({ sku: "  SKU-1  " })],
      }),
    );
    expect(duplicates).toContain("variants.0.sku:Mã SKU bị trùng trong danh sách.");
    expect(duplicates).toContain("variants.1.sku:Mã SKU bị trùng trong danh sách.");

    expect(
      issuePaths(
        validValues({
          hasVariants: true,
          variants: [base, variant({ isDeleted: true })],
        }),
      ),
    ).toEqual([]);
  });

  it("does not invent a SKU format rule", () => {
    expect(
      issuePaths(
        validValues({
          hasVariants: true,
          variants: [variant({ sku: "sku/with spaces:#1", price: 1 })],
        }),
      ),
    ).toEqual([]);
  });
});

describe("buildVariantPayloads", () => {
  it("derives the default variant exactly like the previous form", () => {
    expect(
      buildVariantPayloads(validValues({ name: "Test Product", slug: "" })),
    ).toEqual([
      {
        sku: "TEST P-DEF",
        price: 100000,
        stock_quantity: 100,
        attribute_value_ids: [],
      },
    ]);
  });

  it("keeps persisted variant ids, drops deleted rows and normalizes optionals", () => {
    expect(
      buildVariantPayloads(
        validValues({
          hasVariants: true,
          variants: [
            variant({
              id: 11,
              price: 120000,
              stock_quantity: null,
              attribute_value_ids: [3],
            }),
            variant({
              id: 12,
              price: 150000,
              compare_at_price: 170000,
              stock_quantity: 5,
              isDeleted: true,
            }),
          ],
        }),
      ),
    ).toEqual([
      {
        id: 11,
        sku: "SKU-1",
        price: 120000,
        compare_at_price: null,
        stock_quantity: 0,
        attribute_value_ids: [3],
      },
    ]);
  });

  it("keeps a zero compare-at price and maps payload indexes", () => {
    const values = validValues({
      hasVariants: true,
      variants: [
        variant({ id: 1, sku: "A", compare_at_price: 0 }),
        variant({ id: 2, sku: "B", isDeleted: true }),
        variant({ id: 3, sku: "C" }),
      ],
    });

    expect(buildVariantPayloads(values)[0].compare_at_price).toBe(0);
    expect(mapVariantPayloadIndexes(values)).toEqual([0, 2]);
  });

  it("always includes selected attribute values when creating", () => {
    const [payload] = buildVariantPayloads(
      validValues({
        hasVariants: true,
        variants: [variant({ attribute_value_ids: [3, 4] })],
      }),
    );

    expect(payload.attribute_value_ids).toEqual([3, 4]);
  });
});

describe("buildVariantPayloads on edit", () => {
  const editVariant = (
    overrides: Partial<ProductVariantFormValue> = {},
  ): ProductVariantFormValue =>
    variant({
      id: 11,
      attributeValuesLoaded: true,
      originalAttributeValueIds: [],
      ...overrides,
    });

  const editValues = (
    variants: ProductVariantFormValue[],
  ): ProductFormValues =>
    validValues({ hasVariants: true, variants });

  const updateOptions = { mode: "update" as const, attributesLoaded: true };

  it("omits attribute_value_ids for unchanged variants with no linked values (legacy summary only)", () => {
    const [payload] = buildVariantPayloads(
      editValues([editVariant()]),
      updateOptions,
    );

    expect(payload).toEqual({
      id: 11,
      sku: "SKU-1",
      price: 100,
      compare_at_price: null,
      stock_quantity: 1,
    });
    expect("attribute_value_ids" in payload).toBe(false);
  });

  it("keeps unchanged linked attribute values on a round trip", () => {
    const [payload] = buildVariantPayloads(
      editValues([
        editVariant({
          attribute_value_ids: [3, 4],
          originalAttributeValueIds: [3, 4],
        }),
      ]),
      updateOptions,
    );

    expect(payload.attribute_value_ids).toEqual([3, 4]);
  });

  it("submits [] when previously linked attribute values are deliberately cleared", () => {
    const [payload] = buildVariantPayloads(
      editValues([
        editVariant({
          attribute_value_ids: [],
          originalAttributeValueIds: [3],
        }),
      ]),
      updateOptions,
    );

    expect(payload.attribute_value_ids).toEqual([]);
  });

  it("submits changed attribute assignments", () => {
    const [payload] = buildVariantPayloads(
      editValues([
        editVariant({
          attribute_value_ids: [3, 6],
          originalAttributeValueIds: [3],
        }),
      ]),
      updateOptions,
    );

    expect(payload.attribute_value_ids).toEqual([3, 6]);
  });

  it("omits attribute_value_ids when variant attribute data was not loaded", () => {
    const [payload] = buildVariantPayloads(
      editValues([
        editVariant({
          attributeValuesLoaded: false,
          originalAttributeValueIds: [],
        }),
      ]),
      updateOptions,
    );

    expect(payload).not.toHaveProperty("attribute_value_ids");
  });

  it("includes assigned values when unloaded response data is explicitly given attributes", () => {
    const [payload] = buildVariantPayloads(
      editValues([
        editVariant({
          attributeValuesLoaded: false,
          originalAttributeValueIds: [],
          attribute_value_ids: [5],
        }),
      ]),
      updateOptions,
    );

    expect(payload.attribute_value_ids).toEqual([5]);
  });

  it("omits attribute_value_ids when the attributes catalog is not loaded (missing permission)", () => {
    const [payload] = buildVariantPayloads(
      editValues([
        editVariant({
          attribute_value_ids: [3],
          originalAttributeValueIds: [3],
        }),
      ]),
      { mode: "update", attributesLoaded: false },
    );

    expect(payload).not.toHaveProperty("attribute_value_ids");
  });

  it("includes attribute_value_ids for a newly added SKU on edit, even when empty", () => {
    const [payload] = buildVariantPayloads(
      editValues([variant({ sku: "NEW-1", attribute_value_ids: [] })]),
      { mode: "update", attributesLoaded: false },
    );

    expect(payload).toEqual({
      sku: "NEW-1",
      price: 100,
      compare_at_price: null,
      stock_quantity: 1,
      attribute_value_ids: [],
    });
  });
});

describe("specsToRecord", () => {
  it("trims keys and values, drops empty rows and lets later rows win", () => {
    expect(
      specsToRecord([
        { key: " material ", value: " Cotton " },
        { key: "", value: "bỏ" },
        { key: "origin", value: "" },
        { key: "material", value: "Silk" },
      ]),
    ).toEqual({ material: "Silk" });
  });
});

describe("parseSpecTemplateLabels", () => {
  it("accepts a single label and trailing blank lines", () => {
    expect(parseSpecTemplateLabels("Chất liệu\n\n")).toEqual({
      labels: ["Chất liệu"],
      error: null,
    });
  });

  it("rejects blank lines before the last label", () => {
    expect(parseSpecTemplateLabels("A\n\nB").error).toBe("Dòng 2 không được để trống.");
  });

  it("caps labels at 50 and each label at 160 characters", () => {
    const fifty = Array.from({ length: 50 }, (_, index) => `Nhãn ${index}`).join("\n");
    const fiftyOne = Array.from({ length: 51 }, (_, index) => `Nhãn ${index}`).join("\n");
    expect(parseSpecTemplateLabels(fifty).error).toBeNull();
    expect(parseSpecTemplateLabels(fiftyOne).error).toBe("Chỉ được tối đa 50 nhãn.");
    expect(parseSpecTemplateLabels("a".repeat(160)).error).toBeNull();
    expect(parseSpecTemplateLabels("a".repeat(161)).error).toBe(
      "Dòng 1 vượt quá 160 ký tự.",
    );
  });

  it("rejects case-insensitive duplicates and preserves colons", () => {
    expect(parseSpecTemplateLabels("Cotton\ncotton").error).toBe(
      "Nhãn “cotton” bị trùng.",
    );
    expect(parseSpecTemplateLabels("Chất liệu: Cotton\nXuất xứ: Việt Nam")).toEqual({
      labels: ["Chất liệu: Cotton", "Xuất xứ: Việt Nam"],
      error: null,
    });
  });

  it("rejects an entirely empty value", () => {
    expect(parseSpecTemplateLabels("\n \n").error).toBe(
      "Dòng 1 không được để trống.",
    );
  });
});

describe("specTemplateSchema", () => {
  const paths = (name: string) => {
    const result = specTemplateSchema.safeParse({ name, labels: "A" });
    return result.success
      ? []
      : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
  };

  it("caps the template name at 100 characters", () => {
    expect(paths("a".repeat(100))).toEqual([]);
    expect(paths("a".repeat(101))).toContain("name:Tên mẫu tối đa 100 ký tự.");
    expect(paths("  ")).toContain("name:Tên mẫu không được để trống.");
  });
});

describe("Laravel 422 mapping", () => {
  it("maps nested product paths and collects the rest", () => {
    const mapped = mapProductApiErrors({
      name: ["Tên đã tồn tại.", "Bỏ qua"],
      "variants.0.price": ["Giá sai."],
      "variants.0.attribute_value_ids.2": ["Thuộc tính sai."],
      "specs.1.key": ["Khóa sai."],
      "variants.0.barcode": ["Mã vạch sai."],
      "variants.4.sku": ["SKU sai."],
    });

    expect(mapped.fields).toEqual([
      { path: "name", message: "Tên đã tồn tại." },
      { path: "variants.0.price", message: "Giá sai." },
      { path: "variants.0.attribute_value_ids", message: "Thuộc tính sai." },
      { path: "specs.1.key", message: "Khóa sai." },
      { path: "variants.4.sku", message: "SKU sai." },
    ]);
    expect(mapped.unmapped).toEqual(["Mã vạch sai."]);
  });

  it("points server payload indexes at the visible form rows", () => {
    expect(
      mapProductApiErrors(
        { "variants.0.sku": ["Trùng."], "variants.1.price": ["Sai."] },
        { variantIndexMap: [1, 3] },
      ).fields,
    ).toEqual([
      { path: "variants.1.sku", message: "Trùng." },
      { path: "variants.3.price", message: "Sai." },
    ]);
  });

  it("maps template field errors onto the labels field", () => {
    expect(
      mapSpecTemplateApiErrors({
        name: ["Tên trùng."],
        "fields.0": ["Nhãn sai."],
        fields: ["Danh sách sai."],
      }),
    ).toEqual({
      fields: [
        { path: "name", message: "Tên trùng." },
        { path: "labels", message: "Nhãn sai." },
        { path: "labels", message: "Danh sách sai." },
      ],
      unmapped: [],
    });
  });
});
