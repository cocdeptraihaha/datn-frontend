const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export type CheckoutSubmitValues = {
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
};

export const formatVnd = (dong: number) => vndFormatter.format(dong);

export const newIdempotencyKey = () =>
  `co_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
