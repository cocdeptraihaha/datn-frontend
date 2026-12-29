import type { DiscountFormInput } from "@/lib/merchant-form-schema";
import { formatVnDate, getVietnamDefaultDateRange } from "@/lib/date-utils";

export const DISCOUNT_API_FIELD_MAP: Record<string, keyof DiscountFormInput> = {
  code: "code",
  type: "type",
  value: "value",
  min_requirement: "minOrderValue",
  usage_limit: "usageLimit",
  usage_limit_per_customer: "usageLimitPerCustomer",
  start_date: "startDate",
  end_date: "endDate",
};

export type DiscountStatus = "active" | "expired" | "scheduled";

export interface Discount {
  id: number;
  code: string;
  type: "percentage" | "fixed";
  value: string | number;
  min_requirement: string | number | null;
  usage_limit: number | null;
  usage_limit_per_customer?: number | null;
  start_date: string | null;
  end_date: string | null;
  show_at_checkout?: boolean;
  status: DiscountStatus;
}

export const createEmptyDiscountForm = (
  now: Date = new Date(),
): DiscountFormInput => {
  const range = getVietnamDefaultDateRange(now);
  return {
    code: "",
    type: "percentage",
    value: null,
    minOrderValue: null,
    usageLimit: null,
    usageLimitPerCustomer: null,
    startDate: range.from,
    endDate: range.to,
  };
};

export const emptyForm: DiscountFormInput = {
  code: "",
  type: "percentage",
  value: null,
  minOrderValue: null,
  usageLimit: null,
  usageLimitPerCustomer: null,
  startDate: "",
  endDate: "",
};

export const withStatus = (
  discount: Omit<Discount, "status">,
): Discount => {
  const now = Date.now();
  let status: DiscountStatus = "active";
  if (
    discount.end_date &&
    new Date(discount.end_date).getTime() < now
  ) {
    status = "expired";
  } else if (
    discount.start_date &&
    new Date(discount.start_date).getTime() > now
  ) {
    status = "scheduled";
  }
  return { ...discount, status };
};

export const formatDiscountCurrency = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);

export const formatDiscountDate = (value: string | null) => {
  if (!value) return "Không giới hạn";
  return formatVnDate(value);
};

export const getDiscountValueDisplay = (
  type: string,
  value: string | number,
) => {
  if (type === "percentage") return `${Number(value)}%`;
  return formatDiscountCurrency(Number(value));
};

export const getTypeLabel = (type: string) => {
  switch (type) {
    case "percentage":
      return "Phần trăm (%)";
    case "fixed":
      return "Giảm tiền mặt (VND)";
    default:
      return type;
  }
};
