import { z } from "zod";
import { EMAIL_PATTERN, normalizePhone } from "./form-validation";

/**
 * Client-side contracts for the merchant auth pages, the storefront customer
 * account and review forms, and storefront checkout. Rules mirror the Laravel
 * requests (`LoginRequest`, `RegisterRequest`, `StaffInvitationAcceptRequest`,
 * `ForgotPasswordRequest`, `ResetPasswordRequest`, `StoreCreationRequest`,
 * `UpdateCustomerProfileRequest`, `UpdateCustomerAddressesRequest`,
 * `PlaceOrderRequest`, `StoreReviewRequest`) so obvious mistakes are caught
 * before submitting; the server stays the source of truth for every write.
 * Names are only trimmed/length-checked, never pattern-restricted.
 */

export const NAME_MAX = 255;
export const EMAIL_MAX = 255;
export const PASSWORD_MIN = 8;
export const STORE_NAME_MAX = 180;
export const DOMAIN_MIN = 3;
export const DOMAIN_MAX = 100;
export const TOKEN_MAX = 255;
export const REVIEW_COMMENT_MAX = 1000;

const requiredText = (
  emptyMessage: string,
  max: number,
  maxMessage: string,
) => z.string().trim().min(1, emptyMessage).max(max, maxMessage);

const emailText = (emptyMessage: string) =>
  z
    .string()
    .trim()
    .min(1, emptyMessage)
    .max(EMAIL_MAX, `Email tối đa ${EMAIL_MAX} ký tự.`)
    .regex(EMAIL_PATTERN, "Email không đúng định dạng.");

const optionalEmailText = z
  .string()
  .trim()
  .max(EMAIL_MAX, `Email tối đa ${EMAIL_MAX} ký tự.`)
  .refine(
    (value) => value === "" || EMAIL_PATTERN.test(value),
    "Email không đúng định dạng.",
  );

const passwordText = (emptyMessage: string, minimum: number) =>
  minimum <= 1
    ? z.string().min(1, emptyMessage)
    : z
        .string()
        .min(1, emptyMessage)
        .min(minimum, `Mật khẩu tối thiểu ${minimum} ký tự.`);

// ---------------------------------------------------------------------------
// Merchant auth
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  email: emailText("Vui lòng nhập email."),
  password: passwordText("Vui lòng nhập mật khẩu.", 1),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: requiredText(
      "Vui lòng nhập họ và tên.",
      NAME_MAX,
      `Họ tên tối đa ${NAME_MAX} ký tự.`,
    ),
    email: emailText("Vui lòng nhập email."),
    password: passwordText("Vui lòng nhập mật khẩu.", PASSWORD_MIN),
    password_confirmation: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!values.password_confirmation) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng xác nhận mật khẩu.",
        path: ["password_confirmation"],
      });
      return;
    }
    if (values.password !== values.password_confirmation) {
      ctx.addIssue({
        code: "custom",
        message: "Mật khẩu xác nhận không khớp",
        path: ["password_confirmation"],
      });
    }
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const acceptInvitationSchema = z
  .object({
    token: z.string().superRefine((value, ctx) => {
      if (!value.trim()) {
        ctx.addIssue({ code: "custom", message: "Liên kết mời không hợp lệ." });
        return;
      }
      if (value.length > TOKEN_MAX) {
        ctx.addIssue({
          code: "custom",
          message: `Mã lời mời tối đa ${TOKEN_MAX} ký tự.`,
        });
      }
    }),
    email: emailText("Vui lòng nhập email."),
    password: passwordText("Vui lòng nhập mật khẩu.", PASSWORD_MIN),
    password_confirmation: z.string(),
  })
  .superRefine((values, ctx) => {
    // Only needed when the invite creates a brand-new merchant account; an
    // existing account signs in with its current password instead.
    if (
      values.password_confirmation &&
      values.password !== values.password_confirmation
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Mật khẩu xác nhận không khớp",
        path: ["password_confirmation"],
      });
    }
  });

export type AcceptInvitationFormValues = z.infer<typeof acceptInvitationSchema>;

export const forgotPasswordSchema = z.object({
  email: emailText("Vui lòng nhập email."),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    token: z.string().superRefine((value, ctx) => {
      if (!value.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Liên kết đặt lại mật khẩu không hợp lệ.",
        });
      }
    }),
    email: emailText("Vui lòng nhập email."),
    password: passwordText("Vui lòng nhập mật khẩu.", PASSWORD_MIN),
    password_confirmation: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!values.password_confirmation) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng xác nhận mật khẩu.",
        path: ["password_confirmation"],
      });
      return;
    }
    if (values.password !== values.password_confirmation) {
      ctx.addIssue({
        code: "custom",
        message: "Mật khẩu xác nhận không khớp",
        path: ["password_confirmation"],
      });
    }
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

/** Laravel `alpha_dash` after the UI lowercase/sanitize step. */
const DOMAIN_PATTERN = /^[a-z0-9_-]+$/;

export const createStoreSchema = z.object({
  store_name: requiredText(
    "Vui lòng nhập tên cửa hàng.",
    STORE_NAME_MAX,
    `Tên cửa hàng tối đa ${STORE_NAME_MAX} ký tự.`,
  ),
  domain: z.string().superRefine((value, ctx) => {
    const trimmed = value.trim();
    if (!trimmed) {
      ctx.addIssue({ code: "custom", message: "Vui lòng nhập tên miền phụ." });
      return;
    }
    if (trimmed.length < DOMAIN_MIN) {
      ctx.addIssue({
        code: "custom",
        message: "Tên miền phải có ít nhất 3 ký tự",
      });
      return;
    }
    if (trimmed.length > DOMAIN_MAX) {
      ctx.addIssue({
        code: "custom",
        message: `Tên miền tối đa ${DOMAIN_MAX} ký tự.`,
      });
      return;
    }
    if (!DOMAIN_PATTERN.test(trimmed)) {
      ctx.addIssue({
        code: "custom",
        message: "Tên miền chỉ gồm chữ thường, số, gạch ngang hoặc gạch dưới.",
      });
    }
  }),
});

export type CreateStoreFormValues = z.infer<typeof createStoreSchema>;

// ---------------------------------------------------------------------------
// Storefront customer account
// ---------------------------------------------------------------------------

export const customerProfileSchema = z.object({
  name: requiredText(
    "Vui lòng nhập họ và tên.",
    NAME_MAX,
    `Họ tên tối đa ${NAME_MAX} ký tự.`,
  ),
  gender: z.enum(["", "male", "female", "other"]),
});

export type CustomerProfileFormValues = z.infer<typeof customerProfileSchema>;

export const customerAddressValueSchema = z
  .object({
    street: z.string(),
    provinceCode: z.number().nullable(),
    provinceName: z.string(),
    wardCode: z.number().nullable(),
    wardName: z.string(),
  })
  .superRefine((value, ctx) => {
    if (!value.street.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng nhập địa chỉ chi tiết.",
        path: ["street"],
      });
    }
    if (!value.provinceCode) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng chọn tỉnh/thành.",
        path: ["provinceCode"],
      });
    }
    if (!value.wardCode) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng chọn phường/xã.",
        path: ["wardCode"],
      });
    }
  });

export const customerAddressFormSchema = z.object({
  address: customerAddressValueSchema,
});

export type CustomerAddressFormValues = z.infer<typeof customerAddressFormSchema>;

// ---------------------------------------------------------------------------
// Storefront checkout (delivery text fields only; the picker narrows at submit)
// ---------------------------------------------------------------------------

export const checkoutSchema = z.object({
  name: requiredText(
    "Vui lòng nhập họ và tên.",
    NAME_MAX,
    `Họ tên tối đa ${NAME_MAX} ký tự.`,
  ),
  phone: z.string().superRefine((raw, ctx) => {
    if (!raw.trim()) {
      ctx.addIssue({ code: "custom", message: "Vui lòng nhập số điện thoại." });
      return;
    }
    if (!normalizePhone(raw)) {
      ctx.addIssue({ code: "custom", message: "Số điện thoại không hợp lệ." });
    }
  }),
  email: optionalEmailText,
  notes: z.string(),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

// ---------------------------------------------------------------------------
// Storefront customer login (OTP) and product reviews
// ---------------------------------------------------------------------------

export const customerOtpEmailSchema = z.object({
  email: emailText("Vui lòng nhập email."),
});

export type CustomerOtpEmailValues = z.infer<typeof customerOtpEmailSchema>;

export const customerOtpCodeSchema = z.object({
  code: z.string().superRefine((value, ctx) => {
    if (!/^\d{6}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: "Vui lòng nhập đủ 6 chữ số." });
    }
  }),
});

export type CustomerOtpCodeValues = z.infer<typeof customerOtpCodeSchema>;

export const productReviewSchema = z.object({
  rating: z
    .number()
    .int()
    .min(1, "Vui lòng chọn số sao")
    .max(5, "Vui lòng chọn số sao"),
  comment: z.string().superRefine((raw, ctx) => {
    if (!raw.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng nhập cảm nhận của bạn.",
      });
      return;
    }
    if (raw.length > REVIEW_COMMENT_MAX) {
      ctx.addIssue({
        code: "custom",
        message: `Cảm nhận tối đa ${REVIEW_COMMENT_MAX} ký tự.`,
      });
    }
  }),
});

export type ProductReviewFormValues = z.infer<typeof productReviewSchema>;

// ---------------------------------------------------------------------------
// Laravel 422 mapping
// ---------------------------------------------------------------------------

export type LaravelValidationErrors = Record<string, string[] | string>;

export type MappedFieldError = { path: string; message: string };

export type MappedLaravelErrors = {
  fields: MappedFieldError[];
  unmapped: string[];
};

export type ApiErrorInfo = {
  status?: number;
  message?: string;
  errors?: LaravelValidationErrors;
};

/** Read the status/message/errors of an axios failure without touching the
 * request body (credentials must never reach the console). */
export const readApiError = (error: unknown): ApiErrorInfo => {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: { message?: string; errors?: LaravelValidationErrors };
      };
    }
  ).response;

  return {
    status: response?.status,
    message: response?.data?.message,
    errors: response?.data?.errors,
  };
};

export const mapLaravelErrors = (
  errors: LaravelValidationErrors | undefined,
  fieldMap: Record<string, string>,
): MappedLaravelErrors => {
  const fields: MappedFieldError[] = [];
  const unmapped: string[] = [];

  if (!errors) return { fields, unmapped };

  for (const [key, value] of Object.entries(errors)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (!message) continue;
    const path = fieldMap[key];
    if (path) fields.push({ path, message });
    else unmapped.push(message);
  }

  return { fields, unmapped };
};

export const LOGIN_FIELD_MAP = { email: "email" } as const;
export const REGISTER_FIELD_MAP = {
  name: "name",
  email: "email",
  password: "password",
} as const;
export const ACCEPT_INVITATION_FIELD_MAP = {
  token: "token",
  email: "email",
  password: "password",
  password_confirmation: "password_confirmation",
} as const;
export const FORGOT_PASSWORD_FIELD_MAP = { email: "email" } as const;
export const RESET_PASSWORD_FIELD_MAP = {
  token: "token",
  email: "email",
  password: "password",
  password_confirmation: "password_confirmation",
} as const;
export const CREATE_STORE_FIELD_MAP = {
  store_id: "store_id",
  domain: "domain",
  store_name: "store_name",
} as const;
export const CUSTOMER_PROFILE_FIELD_MAP = {
  name: "name",
  gender: "gender",
} as const;
export const CUSTOMER_ADDRESS_FIELD_MAP = {
  "address.street": "address.street",
  "address.city": "address.provinceCode",
  "address.province_code": "address.provinceCode",
  "address.ward": "address.wardCode",
  "address.ward_code": "address.wardCode",
} as const;
export const PRODUCT_REVIEW_FIELD_MAP = {
  rating: "rating",
  comment: "comment",
} as const;
