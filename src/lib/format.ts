const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

/** "1.234.567 ₫"; missing values render as 0. */
export const formatMoney = (value: number | string | null | undefined) =>
  currency.format(Number(value ?? 0));

/** dd/mm/yyyy, or "—" when there is no value. */
export const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
};

/** dd/mm/yyyy hh:mm, or "—" when there is no value. */
export const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
