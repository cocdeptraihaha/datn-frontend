const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export const formatMoney = (value: number | string | null | undefined) =>
  currency.format(Number(value ?? 0));

export const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
};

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

export const parseVndAmount = (raw: string | null | undefined): number | null => {
  if (raw == null) return null;

  const trimmed = raw.trim();
  if (trimmed === "") return null;

  let digits: string;

  if (/^\d+$/.test(trimmed)) {
    digits = trimmed;
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(trimmed)) {
    const separators = new Set(trimmed.match(/[.,]/g) ?? []);
    if (separators.size > 1) return null;
    digits = trimmed.replace(/[.,]/g, "");
  } else {
    return null;
  }

  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value < 0) return null;

  return value;
};
