export type Plan = {
  id: number;
  name: string;
  slug: string;
  price: string | number;
  interval: string;
  features: string[] | null;
};

export type SubscriptionState = {
  status: string;
  plan: Plan | null;
  is_trial: boolean;
  trial_ends_at: string | null;
  trial_days: number;
  ends_at: string | null;
  days_remaining: number | null;
  trial_available: boolean;
  can_create_store: boolean;
};

export type Choice = "trial" | "paid";

export const formatMoney = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);

export const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
};

export const nextMonthDate = () => {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);

  return date.toISOString();
};

export const STATUS_LABEL: Record<string, string> = {
  trialing: "Đang dùng thử",
  active: "Đang hoạt động",
  expired: "Đã hết hạn",
  cancelled: "Đã huỷ",
  past_due: "Quá hạn thanh toán",
  suspended: "Tạm ngưng",
  none: "Chưa đăng ký",
};
