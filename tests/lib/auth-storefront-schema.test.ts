import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  acceptInvitationSchema,
  checkoutSchema,
  createStoreSchema,
  customerAddressBookFormSchema,
  customerAddressFormSchema,
  customerOtpCodeSchema,
  customerProfileSchema,
  forgotPasswordSchema,
  loginSchema,
  mapLaravelErrors,
  productReviewSchema,
  readApiError,
  registerOtpSchema,
  registerSchema,
  resetPasswordSchema,
  LOGIN_FIELD_MAP,
  CUSTOMER_ADDRESS_FIELD_MAP,
} from "@/lib/auth-storefront-schema";

const messages = (result: z.ZodSafeParseResult<unknown>) =>
  result.success ? [] : result.error.issues.map((issue) => issue.message);

const paths = (result: z.ZodSafeParseResult<unknown>) =>
  result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));

describe("loginSchema", () => {
  it("requires a well-formed email and a non-empty password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);

    const bad = loginSchema.safeParse({ email: "nope", password: "" });
    expect(messages(bad)).toEqual([
      "Email không đúng định dạng.",
      "Vui lòng nhập mật khẩu.",
    ]);
  });

  it("trims surrounding whitespace before validating the email", () => {
    expect(loginSchema.safeParse({ email: "  a@b.co  ", password: "x" }).success).toBe(true);
  });
});

describe("registerSchema", () => {
  it("accepts any human name but enforces length and password rules", () => {
    const ok = registerSchema.safeParse({
      name: "Nguyễn Thị Ánh Tuyết",
      email: "a@b.co",
      password: "12345678",
      password_confirmation: "12345678",
    });
    expect(ok.success).toBe(true);

    const bad = registerSchema.safeParse({
      name: "   ",
      email: "a@b.co",
      password: "short",
      password_confirmation: "different",
    });
    expect(messages(bad)).toContain("Vui lòng nhập họ và tên.");
    expect(messages(bad)).toContain("Mật khẩu tối thiểu 8 ký tự.");
    expect(paths(bad)).toContain("password_confirmation");
  });

  it("does not restrict names to a character pattern", () => {
    const names = ["Lê Văn Ứng", "O'Brien", "Zoe", "Nguyễn 123"];
    for (const name of names) {
      const result = registerSchema.safeParse({
        name,
        email: "a@b.co",
        password: "12345678",
        password_confirmation: "12345678",
      });
      expect(result.success).toBe(true);
    }
  });
});

describe("registerOtpSchema", () => {
  it("requires exactly six digits for the registration OTP", () => {
    expect(registerOtpSchema.safeParse({ otp: "123456" }).success).toBe(true);
    expect(messages(registerOtpSchema.safeParse({ otp: "12345" }))).toEqual([
      "Vui lòng nhập đủ 6 chữ số.",
    ]);
    expect(registerOtpSchema.safeParse({ otp: "12345a" }).success).toBe(false);
  });
});

describe("acceptInvitationSchema", () => {
  it("requires a token and lets a returning account skip confirmation", () => {
    const ok = acceptInvitationSchema.safeParse({
      token: "tok",
      email: "a@b.co",
      password: "12345678",
      password_confirmation: "",
    });
    expect(ok.success).toBe(true);

    const bad = acceptInvitationSchema.safeParse({
      token: "",
      email: "a@b.co",
      password: "12345678",
      password_confirmation: "",
    });
    expect(messages(bad)).toContain("Liên kết mời không hợp lệ.");
  });

  it("rejects a mismatch when a confirmation is provided", () => {
    const bad = acceptInvitationSchema.safeParse({
      token: "tok",
      email: "a@b.co",
      password: "12345678",
      password_confirmation: "87654321",
    });
    expect(messages(bad)).toContain("Mật khẩu xác nhận không khớp");
  });
});

describe("forgot/reset password", () => {
  it("validates the forgot email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.co" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "" }).success).toBe(false);
  });

  it("requires a token, valid email, min-length password and matching confirmation", () => {
    const ok = resetPasswordSchema.safeParse({
      token: "tok",
      email: "a@b.co",
      password: "12345678",
      password_confirmation: "12345678",
    });
    expect(ok.success).toBe(true);

    const bad = resetPasswordSchema.safeParse({
      token: "",
      email: "bad",
      password: "short",
      password_confirmation: "",
    });
    expect(messages(bad)).toContain("Liên kết đặt lại mật khẩu không hợp lệ.");
    expect(messages(bad)).toContain("Vui lòng xác nhận mật khẩu.");
  });
});

describe("createStoreSchema", () => {
  it("accepts DNS-safe lowercase labels with interior hyphens", () => {
    for (const domain of ["my-shop", "shop-123", "a1b", "x".repeat(63)]) {
      expect(
        createStoreSchema.safeParse({ store_name: "Shop", domain }).success,
      ).toBe(true);
    }
  });

  it("requires a name and enforces domain length bounds", () => {
    expect(
      messages(createStoreSchema.safeParse({ store_name: "", domain: "ab" })),
    ).toEqual(["Vui lòng nhập tên cửa hàng.", "Tên miền phải có ít nhất 3 ký tự"]);

    expect(
      messages(
        createStoreSchema.safeParse({ store_name: "Shop", domain: "a".repeat(64) }),
      ),
    ).toEqual(["Tên miền tối đa 63 ký tự."]);
  });

  it("rejects uppercase, spaced, underscored and edge-hyphenated subdomains", () => {
    for (const domain of ["My Shop", "MyShop", "my_shop", "-shop", "shop-"]) {
      expect(
        createStoreSchema.safeParse({ store_name: "Shop", domain }).success,
      ).toBe(false);
    }
  });

  it("rejects reserved domain labels", () => {
    for (const domain of ["www", "api", "platform", "ipn-sandbox"]) {
      expect(
        messages(createStoreSchema.safeParse({ store_name: "Shop", domain })),
      ).toEqual(["Tên miền này là tên miền hệ thống, vui lòng chọn tên khác."]);
    }
  });
});

describe("customerProfileSchema", () => {
  it("accepts the empty gender sentinel and known values", () => {
    expect(customerProfileSchema.safeParse({ name: "A", gender: "" }).success).toBe(true);
    expect(customerProfileSchema.safeParse({ name: "A", gender: "male" }).success).toBe(true);
    expect(customerProfileSchema.safeParse({ name: "A", gender: "nope" }).success).toBe(false);
  });
});

describe("customerAddressFormSchema", () => {
  it("requires street, province and ward", () => {
    const bad = customerAddressFormSchema.safeParse({
      address: { street: " ", provinceCode: null, provinceName: "", wardCode: null, wardName: "" },
    });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      expect(bad.error.issues.map((issue) => issue.path.join("."))).toEqual(
        expect.arrayContaining(["address.street", "address.provinceCode", "address.wardCode"]),
      );
    }

    const ok = customerAddressFormSchema.safeParse({
      address: {
        street: "12 Lê Lợi",
        provinceCode: 79,
        provinceName: "TP.HCM",
        wardCode: 26743,
        wardName: "Bến Thành",
      },
    });
    expect(ok.success).toBe(true);
  });
});

describe("checkoutSchema", () => {
  it("accepts a formatted phone and valid email", () => {
    const result = checkoutSchema.safeParse({
      name: "Nguyễn Văn A",
      phone: "090 123 4567",
      email: "buyer@example.test",
      notes: "",
    });
    expect(result.success).toBe(true);
  });

  it("requires a valid email for guests as well", () => {
    const result = checkoutSchema.safeParse({
      name: "A",
      phone: "0901234567",
      email: "",
      notes: "",
    });
    expect(messages(result)).toContain("Vui lòng nhập email.");
  });

  it("rejects an invalid phone and malformed email", () => {
    const result = checkoutSchema.safeParse({
      name: "A",
      phone: "090abc1234",
      email: "not-an-email",
      notes: "",
    });
    expect(messages(result)).toEqual(
      expect.arrayContaining(["Số điện thoại không hợp lệ.", "Email không đúng định dạng."]),
    );
  });
});

describe("customerAddressBookFormSchema", () => {
  it("requires recipient name, valid phone and full address", () => {
    const bad = customerAddressBookFormSchema.safeParse({
      name: " ",
      phone: "090abc1234",
      address: { street: "", provinceCode: null, provinceName: "", wardCode: null, wardName: "" },
      is_default: false,
    });
    expect(messages(bad)).toEqual(
      expect.arrayContaining([
        "Vui lòng nhập tên người nhận.",
        "Số điện thoại không hợp lệ.",
        "Vui lòng nhập địa chỉ chi tiết.",
      ]),
    );

    const ok = customerAddressBookFormSchema.safeParse({
      name: "Nguyễn Văn A",
      phone: "090 123 4567",
      address: {
        street: "12 Lê Lợi",
        provinceCode: 79,
        provinceName: "TP.HCM",
        wardCode: 26743,
        wardName: "Bến Thành",
      },
      is_default: true,
    });
    expect(ok.success).toBe(true);
  });
});

describe("customerOtpCodeSchema", () => {
  it("requires exactly six digits", () => {
    expect(customerOtpCodeSchema.safeParse({ code: "123456" }).success).toBe(true);
    expect(customerOtpCodeSchema.safeParse({ code: "12345" }).success).toBe(false);
    expect(customerOtpCodeSchema.safeParse({ code: "12345a" }).success).toBe(false);
  });
});

describe("productReviewSchema", () => {
  it("requires a 1-5 rating and a non-empty comment within 1000 chars", () => {
    expect(productReviewSchema.safeParse({ rating: 5, comment: "Hay" }).success).toBe(true);
    expect(productReviewSchema.safeParse({ rating: 0, comment: "Hay" }).success).toBe(false);
    expect(productReviewSchema.safeParse({ rating: 6, comment: "Hay" }).success).toBe(false);
    expect(productReviewSchema.safeParse({ rating: 5, comment: "  " }).success).toBe(false);
    expect(
      productReviewSchema.safeParse({ rating: 5, comment: "a".repeat(1001) }).success,
    ).toBe(false);
  });
});

describe("mapLaravelErrors", () => {
  it("maps known keys and collects the rest", () => {
    const result = mapLaravelErrors(
      {
        email: ["Sai thông tin."],
        password: ["Sai mật khẩu.", "Khác."],
        something_else: ["Không gắn được."],
      },
      LOGIN_FIELD_MAP,
    );
    expect(result.fields).toEqual([{ path: "email", message: "Sai thông tin." }]);
    expect(result.unmapped).toEqual(["Sai mật khẩu.", "Không gắn được."]);
  });

  it("maps nested customer address keys", () => {
    const result = mapLaravelErrors(
      { "address.city": ["Thành phố không hợp lệ."] },
      CUSTOMER_ADDRESS_FIELD_MAP,
    );
    expect(result.fields).toEqual([
      { path: "address.provinceCode", message: "Thành phố không hợp lệ." },
    ]);
  });
});

describe("readApiError", () => {
  it("extracts status/message/errors and never touches the request body", () => {
    const error = {
      config: { data: JSON.stringify({ password: "secret" }) },
      response: {
        status: 422,
        data: { message: "Lỗi", errors: { email: ["Sai."] } },
      },
    };
    expect(readApiError(error)).toEqual({
      status: 422,
      message: "Lỗi",
      errors: { email: ["Sai."] },
    });
  });

  it("returns empty info for a non-axios error", () => {
    expect(readApiError(new Error("network"))).toEqual({
      status: undefined,
      message: undefined,
      errors: undefined,
    });
  });
});
