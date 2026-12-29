import { describe, expect, it } from "vitest";
import {
  DISCOUNT_MONEY_MAX,
  INTEGER_MAX,
  LOCATION_CODE_MAX,
  attributeFormSchema,
  attributeValueFormSchema,
  categoryFormSchema,
  discountFormSchema,
  groupFieldPaths,
  inventoryAdjustSchema,
  locationFormSchema,
  mapMerchantApiErrors,
  pickFieldPaths,
  staffInviteSchema,
  staffPermissionSchema,
} from "@/lib/merchant-form-schema";

const issuePaths = (
  schema: { safeParse: (value: unknown) => { success: boolean; error?: { issues: Array<{ path: PropertyKey[]; message: string }> } } },
  values: unknown,
) => {
  const result = schema.safeParse(values);
  return result.success
    ? []
    : result.error!.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
};

describe("categoryFormSchema", () => {
  it("requires a name capped at 255 characters", () => {
    expect(
      issuePaths(categoryFormSchema, { name: "  ", slug: "", parent_id: "" }),
    ).toContain("name:Vui lòng nhập tên danh mục.");
    expect(
      issuePaths(categoryFormSchema, { name: "a".repeat(255), slug: "", parent_id: "" }),
    ).toEqual([]);
    expect(
      issuePaths(categoryFormSchema, { name: "a".repeat(256), slug: "", parent_id: "" }),
    ).toContain("name:Tên danh mục tối đa 255 ký tự.");
  });

  it("allows a blank slug and caps a provided one", () => {
    expect(
      issuePaths(categoryFormSchema, { name: "Áo", slug: "", parent_id: "" }),
    ).toEqual([]);
    expect(
      issuePaths(categoryFormSchema, {
        name: "Áo",
        slug: "x".repeat(256),
        parent_id: "",
      }),
    ).toContain("slug:Đường dẫn tối đa 255 ký tự.");
  });
});

describe("attribute schemas", () => {
  it("requires name, code and a known type", () => {
    const errors = issuePaths(attributeFormSchema, {
      name: " ",
      code: "",
      type: "wat",
    });
    expect(errors).toContain("name:Vui lòng nhập tên hiển thị.");
    expect(errors).toContain("code:Vui lòng nhập mã code.");
    expect(errors).toContain("type:Loại thuộc tính không hợp lệ.");
  });

  it("bounds attribute values", () => {
    expect(issuePaths(attributeValueFormSchema, { value: "", label: "", color_code: "" })).toContain(
      "value:Vui lòng nhập giá trị.",
    );
    expect(
      issuePaths(attributeValueFormSchema, {
        value: "XL",
        label: "l".repeat(256),
        color_code: "c".repeat(51),
      }),
    ).toEqual([
      "label:Nhãn tối đa 255 ký tự.",
      "color_code:Mã màu tối đa 50 ký tự.",
    ]);
  });
});

describe("locationFormSchema", () => {
  it("bounds the warehouse code by varchar(50) and requires both address codes", () => {
    const errors = issuePaths(locationFormSchema, {
      name: "Kho chính",
      code: "x".repeat(LOCATION_CODE_MAX + 1),
      province_code: null,
      ward_code: null,
      street: "",
    });
    expect(errors).toContain("code:Mã kho tối đa 50 ký tự.");
    expect(errors).toContain("province_code:Vui lòng chọn tỉnh/thành.");
    expect(errors).toContain("ward_code:Vui lòng chọn phường/xã.");
  });

  it("accepts a complete address", () => {
    expect(
      issuePaths(locationFormSchema, {
        name: "Kho chính",
        code: "WH01",
        province_code: 79,
        ward_code: 26734,
        street: "12 Lê Lợi",
      }),
    ).toEqual([]);
  });
});

describe("inventoryAdjustSchema", () => {
  it("requires a positive integer quantity inside the integer column", () => {
    expect(issuePaths(inventoryAdjustSchema, { type: "add", qty: null })).toContain(
      "qty:Vui lòng nhập số lượng hợp lệ.",
    );
    expect(issuePaths(inventoryAdjustSchema, { type: "add", qty: 0 })).toContain(
      "qty:Số lượng phải lớn hơn 0.",
    );
    expect(issuePaths(inventoryAdjustSchema, { type: "add", qty: 1.5 })).toContain(
      "qty:Số lượng phải là số nguyên.",
    );
    expect(
      issuePaths(inventoryAdjustSchema, { type: "add", qty: INTEGER_MAX + 1 }),
    ).toContain("qty:Số lượng vượt quá giới hạn cho phép.");
    expect(issuePaths(inventoryAdjustSchema, { type: "add", qty: 1 })).toEqual([]);
  });
});

describe("discountFormSchema", () => {
  const valid = {
    code: "SUMMER",
    type: "percentage" as const,
    value: 10,
    minOrderValue: null,
    usageLimit: null,
    usageLimitPerCustomer: null,
    startDate: "2026-12-01",
    endDate: "2026-12-31",
  };

  it("accepts the valid form and blank optionals", () => {
    expect(issuePaths(discountFormSchema, valid)).toEqual([]);
    expect(issuePaths(discountFormSchema, { ...valid, usageLimitPerCustomer: 1 })).toEqual([]);
    expect(issuePaths(discountFormSchema, { ...valid, usageLimitPerCustomer: 0 })).toContain(
      "usageLimitPerCustomer:Giới hạn lượt/khách phải là số nguyên dương.",
    );
    expect(issuePaths(discountFormSchema, { ...valid, value: 0 })).toEqual([]);
  });

  it("keeps the business cap at 100% for percentage discounts", () => {
    expect(issuePaths(discountFormSchema, { ...valid, value: 100 })).toEqual([]);
    expect(issuePaths(discountFormSchema, { ...valid, value: 100.5 })).toContain(
      "value:Phần trăm giảm tối đa là 100%.",
    );
  });

  it("bounds money by decimal(10,2) and usage by int", () => {
    expect(
      issuePaths(discountFormSchema, { ...valid, value: DISCOUNT_MONEY_MAX + 0.01 }),
    ).toContain("value:Mức giảm vượt quá giới hạn cho phép.");
    expect(
      issuePaths(discountFormSchema, { ...valid, value: 1.234 }),
    ).toContain(
      "value:Mức giảm phải là số không âm, tối đa 2 chữ số thập phân.",
    );
    expect(
      issuePaths(discountFormSchema, { ...valid, minOrderValue: -1 }),
    ).toContain(
      "minOrderValue:Giá trị tối thiểu phải là số không âm, tối đa 2 chữ số thập phân.",
    );
    expect(
      issuePaths(discountFormSchema, { ...valid, minOrderValue: 1.234 }),
    ).toContain(
      "minOrderValue:Giá trị tối thiểu phải là số không âm, tối đa 2 chữ số thập phân.",
    );
    expect(
      issuePaths(discountFormSchema, { ...valid, usageLimit: 0 }),
    ).toContain("usageLimit:Giới hạn sử dụng phải là số nguyên dương.");
    expect(
      issuePaths(discountFormSchema, { ...valid, usageLimit: INTEGER_MAX + 1 }),
    ).toContain("usageLimit:Giới hạn sử dụng vượt quá giới hạn cho phép.");
  });

  it("rejects an end date before the start date", () => {
    expect(
      issuePaths(discountFormSchema, {
        ...valid,
        startDate: "2026-12-10",
        endDate: "2026-12-09",
      }),
    ).toContain("endDate:Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.");
  });
});

describe("staff schemas", () => {
  it("validates the invitation identity and group selection", () => {
    const errors = issuePaths(staffInviteSchema, {
      name: "",
      email: "not-an-email",
      groups: [],
    });
    expect(errors).toContain("name:Vui lòng nhập họ tên.");
    expect(errors).toContain("email:Email không đúng định dạng.");
    expect(errors).toContain("groups:Chọn ít nhất một nhóm quyền.");

    expect(
      issuePaths(staffInviteSchema, {
        name: "Nhân viên",
        email: "staff@example.com",
        groups: ["orders"],
      }),
    ).toEqual([]);
  });

  it("requires at least one known group for a permission update", () => {
    expect(issuePaths(staffPermissionSchema, { groups: [] })).toContain(
      "groups:Chọn ít nhất một nhóm quyền.",
    );
    expect(
      issuePaths(staffPermissionSchema, { groups: ["wat"] }),
    ).toContain("groups.0:Nhóm quyền không hợp lệ.");
    expect(issuePaths(staffPermissionSchema, { groups: ["catalog"] })).toEqual([]);
  });
});

describe("422 mapping helpers", () => {
  it("maps allowed and grouped keys, collecting the rest", () => {
    expect(
      mapMerchantApiErrors(
        {
          name: ["Tên sai."],
          slug: ["Slug sai.", "Bỏ qua"],
          media_id: ["Media sai."],
        },
        pickFieldPaths(["name", "slug"]),
      ),
    ).toEqual({
      fields: [
        { path: "name", message: "Tên sai." },
        { path: "slug", message: "Slug sai." },
      ],
      unmapped: ["Media sai."],
    });

    expect(
      mapMerchantApiErrors(
        { "groups.0": ["Nhóm sai."], groups: ["Thiếu nhóm."] },
        groupFieldPaths([]),
      ).fields,
    ).toEqual([
      { path: "groups", message: "Nhóm sai." },
      { path: "groups", message: "Thiếu nhóm." },
    ]);
  });
});
