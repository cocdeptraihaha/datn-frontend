/**
 * Shared client-side primitives still used by the storefront: email/phone
 * normalization and mapping Laravel 422 `errors` onto checkout fields. These
 * mirror the Laravel request rules so obvious mistakes are caught before
 * submitting, while the server remains the source of truth for every write.
 * Form-level rules now live in the zod schema modules.
 */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value: string): boolean =>
  EMAIL_PATTERN.test(value.trim());

/**
 * Normalize a phone number to an E.164-ish string while preserving leading
 * zeros. Spaces, dots, hyphens and parentheses are formatting only; any other
 * character (letters included) makes the number invalid. A single `+` is only
 * allowed at the very start.
 */
export const normalizePhone = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Only digits plus common formatting characters are accepted.
  if (/[^\d+\s().-]/.test(trimmed)) return null;

  const plusCount = (trimmed.match(/\+/g) ?? []).length;
  if (plusCount > 1) return null;
  if (plusCount === 1 && !trimmed.startsWith("+")) return null;

  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;

  return `${trimmed.startsWith("+") ? "+" : ""}${digits}`;
};

export type CheckoutFieldErrors = {
  name?: string;
  phone?: string;
  email?: string;
  notes?: string;
};

export type CheckoutAddressErrors = {
  street?: string;
  province?: string;
  ward?: string;
};

const firstMessage = (value: string[] | string | undefined): string | undefined => {
  if (Array.isArray(value)) return value[0];
  return typeof value === "string" ? value : undefined;
};

/**
 * Map Laravel 422 `errors` keys (including nested `shipping_address.*`) onto
 * checkout fields. Anything that cannot be shown on a field is returned in
 * `unmapped` so the caller can surface it as a form-level message.
 */
export const mapCheckoutValidationErrors = (
  errors?: Record<string, string[] | string>,
): {
  fields: CheckoutFieldErrors;
  address: CheckoutAddressErrors;
  unmapped: string[];
} => {
  const fields: CheckoutFieldErrors = {};
  const address: CheckoutAddressErrors = {};
  const unmapped: string[] = [];

  if (!errors) return { fields, address, unmapped };

  for (const [key, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;

    switch (key) {
      case "customer_name":
        fields.name = message;
        break;
      case "customer_phone":
        fields.phone = message;
        break;
      case "customer_email":
        fields.email = message;
        break;
      case "notes":
        fields.notes = message;
        break;
      case "shipping_address.address":
        address.street = message;
        break;
      case "shipping_address.province_code":
      case "shipping_address.city":
        address.province = message;
        break;
      case "shipping_address.ward_code":
      case "shipping_address.ward":
        address.ward = message;
        break;
      default:
        unmapped.push(message);
        break;
    }
  }

  return { fields, address, unmapped };
};
