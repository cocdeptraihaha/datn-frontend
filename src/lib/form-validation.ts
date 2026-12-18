export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value: string): boolean =>
  EMAIL_PATTERN.test(value.trim());

export const normalizePhone = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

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
