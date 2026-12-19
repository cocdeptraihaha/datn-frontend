export type CouponItem = {
  id: number;
  code?: string | null;
  discount_type?: string | null;
  value?: number | string | null;
  max_redemptions?: number | null;
  redeemed_count?: number | null;
  starts_at?: string | null;
  expires_at?: string | null;
  is_active?: boolean | null;
  status?: string | null;
};

export type CouponForm = {
  code: string;
  discountType: string;
  discountValue: string;
  maxUses: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
};

export const EMPTY_COUPON_FORM: CouponForm = {
  code: "",
  discountType: "percent",
  discountValue: "10",
  maxUses: "",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

export const couponStatus = (coupon: CouponItem): string => {
  if (coupon.status) return coupon.status.toLowerCase();
  if (coupon.is_active === false) return "disabled";
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) return "expired";
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > Date.now()) return "pending";
  return "active";
};

export const couponDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export const toLocalInputValue = (value?: string | null): string =>
  value
    ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";

export function couponToForm(coupon: CouponItem | null): CouponForm {
  if (!coupon) return { ...EMPTY_COUPON_FORM };
  return {
    code: coupon.code || "",
    discountType: coupon.discount_type === "fixed" ? "fixed" : "percent",
    discountValue: String(coupon.value ?? ""),
    maxUses:
      coupon.max_redemptions !== null && coupon.max_redemptions !== undefined
        ? String(coupon.max_redemptions)
        : "",
    startsAt: toLocalInputValue(coupon.starts_at),
    expiresAt: toLocalInputValue(coupon.expires_at),
    isActive: coupon.is_active !== false,
  };
}
